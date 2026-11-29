import * as v from 'valibot'
import { type Provider, ProviderError, type ProviderErrorKind } from '../../core/domain'

/**
 * Thin fetch wrapper shared by the Microsoft and Google adapters (ADR 0007,
 * ADR 0011): token injection, pacing, backoff with jitter, Retry-After, and
 * translation of every failure into a ProviderError.
 *
 * Retry rules:
 * - reads (GET) retry rate limits, 408, 5xx, network errors and broken bodies;
 * - writes (POST) retry only rate limits (429, 403 rate-limit reasons), which
 *   certainly were not applied. A write failure that may have been applied
 *   (network error, timeout, 408, 5xx, a 2xx body that cannot be read) is
 *   thrown at once as `transient` for the engine to resolve.
 * - Rate limits get their own time budget (Google's per-minute limits need
 *   up to a minute); a daily quota or a long Retry-After is thrown at once.
 *
 * Error messages and causes never include response bodies, URLs or tokens:
 * a cause is reduced to its error name.
 */

/** Supplies access tokens to the HTTP client only; implemented by each provider's auth adapter. */
export interface TokenSource {
  /** A valid token, or ProviderError('auth') if the user must sign in again. */
  getAccessToken(): Promise<string>
}

export interface RetryPolicy {
  /** Attempts for server and network errors, including the first one. */
  maxAttempts: number
  baseDelayMs: number
  maxDelayMs: number
  /** Total time spent waiting on rate limits for one request. */
  throttleBudgetMs: number
  /** A longer Retry-After is not waited for here: the error goes up so the run can pause. */
  maxRetryAfterMs: number
}

export interface WaitInfo {
  provider: Provider
  reason: 'throttled' | 'transient'
  attempt: number
  delayMs: number
}

export interface HttpClientOptions {
  provider: Provider
  /** e.g. `https://graph.microsoft.com/v1.0` */
  baseUrl: string
  tokens: TokenSource
  retry?: Partial<RetryPolicy>
  /** Minimum gap between requests, to stay under rate limits. */
  minIntervalMs?: number
  timeoutMs?: number
  /** Extra headers on every request (e.g. Graph `Prefer`). */
  headers?: Record<string, string>
  /** Told before every backoff wait, so the UI can say it is waiting. */
  onWait?: (info: WaitInfo) => void
  fetch?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  now?: () => number
  random?: () => number
}

export type Query = Record<string, string | number | boolean | undefined>

/** What a read-only adapter may use: no write methods at all. */
export type ReadOnlyHttp = Pick<HttpClient, 'get' | 'getUrl'>

const DEFAULT_RETRY: RetryPolicy = {
  maxAttempts: 6,
  baseDelayMs: 500,
  maxDelayMs: 30_000,
  throttleBudgetMs: 90_000,
  maxRetryAfterMs: 60_000,
}

/** Google 403 reasons that mean "slow down", not "forbidden". */
const RATE_LIMIT_REASONS = new Set(['rateLimitExceeded', 'userRateLimitExceeded'])
/** Daily quota: waiting seconds will not help, the run should pause. */
const QUOTA_REASONS = new Set(['dailyLimitExceeded', 'quotaExceeded'])

/** Google error bodies (ADR 0004: external data is parsed, not cast). */
const GoogleErrorBody = v.object({
  error: v.object({
    status: v.optional(v.string()),
    errors: v.optional(v.array(v.object({ reason: v.optional(v.string()) }))),
  }),
})

/**
 * Builds a URL path with every interpolated value percent-encoded, so ids
 * from APIs or storage can never change the path: path`/lists/${id}/tasks`.
 * Empty, "." and ".." values are rejected: URL parsing would resolve them.
 */
export function path(strings: TemplateStringsArray, ...values: string[]): string {
  for (const value of values) {
    if (value === '' || value === '.' || value === '..') {
      throw new RangeError('Invalid path segment')
    }
  }
  return strings.reduce(
    (out, part, i) => out + part + (i < values.length ? encodeURIComponent(values[i] ?? '') : ''),
    '',
  )
}

/** Parses Retry-After (seconds or HTTP date) into milliseconds. */
export function parseRetryAfter(value: string | null, nowMs: number): number | undefined {
  if (!value) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
  const date = Date.parse(value)
  return Number.isNaN(date) ? undefined : Math.max(0, date - nowMs)
}

async function googleError(response: Response) {
  try {
    const parsed = v.safeParse(GoogleErrorBody, await response.clone().json())
    if (!parsed.success) return undefined
    return { status: parsed.output.error.status, reason: parsed.output.error.errors?.[0]?.reason }
  } catch {
    return undefined
  }
}

/** Keeps only the error type: messages of parse and network errors can quote bodies and hosts. */
const safeCause = (cause: unknown) => ({ name: cause instanceof Error ? cause.name : 'Error' })

interface Failure {
  kind: ProviderErrorKind
  status?: number
  retryAfterMs?: number
  /** Certainly not applied by the server (safe to retry a write). */
  notApplied: boolean
  /** Waiting a bit may help. */
  retryable: boolean
  causeName?: string
}

class FailureSignal {
  readonly failure: Failure
  constructor(failure: Failure) {
    this.failure = failure
  }
}

export class HttpClient {
  private readonly options: HttpClientOptions
  private readonly retry: RetryPolicy
  private readonly origin: string
  private readonly fetchImpl: typeof fetch
  private readonly sleep: (ms: number) => Promise<void>
  private readonly now: () => number
  private readonly random: () => number
  private nextSlot = 0

  constructor(options: HttpClientOptions) {
    this.options = options
    this.retry = { ...DEFAULT_RETRY, ...options.retry }
    this.origin = new URL(options.baseUrl).origin
    this.fetchImpl = options.fetch ?? ((input, init) => globalThis.fetch(input, init))
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
    this.now = options.now ?? Date.now
    this.random = options.random ?? Math.random
  }

  /** GET a path under the base URL; returns the parsed JSON (validate it in the adapter). */
  get(pathname: string, query?: Query): Promise<unknown> {
    return this.withUrl(
      () => this.url(pathname, query),
      (url) => this.send('GET', url),
    )
  }

  /** GET an absolute URL from the API (e.g. `@odata.nextLink`); must stay on the same origin. */
  getUrl(absoluteUrl: string): Promise<unknown> {
    return this.withUrl(
      () => {
        const url = URL.parse(absoluteUrl)
        if (!url || url.origin !== this.origin) throw new RangeError('Invalid API link')
        return url
      },
      (url) => this.send('GET', url),
    )
  }

  post(pathname: string, body: unknown, query?: Query): Promise<unknown> {
    return this.withUrl(
      () => this.url(pathname, query),
      (url) => this.send('POST', url, body),
    )
  }

  /** URL problems become a permanent ProviderError, never a raw TypeError holding the URL. */
  private withUrl(build: () => URL, use: (url: URL) => Promise<unknown>): Promise<unknown> {
    let url: URL
    try {
      url = build()
    } catch {
      return Promise.reject(
        this.error(
          { kind: 'permanent', notApplied: true, retryable: false },
          'Invalid request URL',
        ),
      )
    }
    return use(url)
  }

  private url(pathname: string, query?: Query): URL {
    const base = this.options.baseUrl.replace(/\/$/, '')
    const url = new URL(base + (pathname.startsWith('/') ? pathname : `/${pathname}`))
    if (url.origin !== this.origin) throw new RangeError('Path escaped the API origin')
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
    return url
  }

  private async send(method: 'GET' | 'POST', url: URL, body?: unknown): Promise<unknown> {
    const isWrite = method !== 'GET'
    let throttledWaitMs = 0
    for (let attempt = 1; ; attempt++) {
      let failure: Failure
      try {
        return await this.attempt(method, url, body)
      } catch (error) {
        // Errors from the token source are already ProviderErrors: pass them through unchanged.
        if (!(error instanceof FailureSignal)) throw error
        failure = error.failure
      }

      const throttled = failure.kind === 'throttled'
      const delayMs = failure.retryAfterMs ?? this.backoff(attempt)
      const withinBudget = throttled
        ? throttledWaitMs + delayMs <= this.retry.throttleBudgetMs
        : attempt < this.retry.maxAttempts
      const mayRetry =
        failure.retryable &&
        (!isWrite || failure.notApplied) &&
        withinBudget &&
        delayMs <= this.retry.maxRetryAfterMs
      if (!mayRetry) throw this.error(failure, `${method} request failed`)

      if (throttled) throttledWaitMs += delayMs
      this.options.onWait?.({
        provider: this.options.provider,
        reason: throttled ? 'throttled' : 'transient',
        attempt,
        delayMs,
      })
      await this.sleep(delayMs)
    }
  }

  /** One request. Resolves with JSON, rejects with a FailureSignal or the token source's ProviderError. */
  private async attempt(method: string, url: URL, body?: unknown): Promise<unknown> {
    let token: string
    try {
      token = await this.options.tokens.getAccessToken()
    } catch (error) {
      if (error instanceof ProviderError) throw error
      throw this.error(
        { kind: 'auth', notApplied: true, retryable: false, causeName: safeCause(error).name },
        'No access token',
      )
    }
    await this.pace()

    let response: Response
    try {
      response = await this.fetchImpl(url, {
        method,
        headers: {
          ...this.options.headers,
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(this.options.timeoutMs ?? 30_000),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
      })
    } catch (cause) {
      // Network error or timeout: the request may or may not have reached the server.
      throw new FailureSignal({
        kind: 'transient',
        notApplied: false,
        retryable: true,
        causeName: safeCause(cause).name,
      })
    }

    if (response.ok) {
      if (response.status === 204) return undefined
      try {
        return await response.json()
      } catch (cause) {
        // Body cut off or not JSON: the request itself may have been applied.
        throw new FailureSignal({
          kind: 'transient',
          status: response.status,
          notApplied: false,
          retryable: true,
          causeName: safeCause(cause).name,
        })
      }
    }
    throw new FailureSignal(await this.classify(response))
  }

  private async classify(response: Response): Promise<Failure> {
    const status = response.status
    const retryAfterMs = parseRetryAfter(response.headers.get('Retry-After'), this.now())
    const withRetryAfter = retryAfterMs !== undefined ? { retryAfterMs } : {}
    if (status === 401) return { kind: 'auth', status, notApplied: true, retryable: false }
    if (status === 429) {
      return { kind: 'throttled', status, notApplied: true, retryable: true, ...withRetryAfter }
    }
    if (status === 403) {
      const details = await googleError(response)
      if (details?.reason && QUOTA_REASONS.has(details.reason)) {
        return { kind: 'throttled', status, notApplied: true, retryable: false }
      }
      if (
        (details?.reason && RATE_LIMIT_REASONS.has(details.reason)) ||
        details?.status === 'RESOURCE_EXHAUSTED'
      ) {
        return { kind: 'throttled', status, notApplied: true, retryable: true, ...withRetryAfter }
      }
      return { kind: 'permanent', status, notApplied: true, retryable: false }
    }
    if (status === 408 || status >= 500) {
      return { kind: 'transient', status, notApplied: false, retryable: true, ...withRetryAfter }
    }
    return { kind: 'permanent', status, notApplied: true, retryable: false }
  }

  /** Exponential backoff with "equal jitter": half fixed, half random. */
  private backoff(attempt: number): number {
    const cap = Math.min(this.retry.maxDelayMs, this.retry.baseDelayMs * 2 ** (attempt - 1))
    return Math.round(cap / 2 + (this.random() * cap) / 2)
  }

  /** Reserves the next slot before waiting, so concurrent calls stay spaced too. */
  private async pace(): Promise<void> {
    const interval = this.options.minIntervalMs ?? 0
    if (interval <= 0) return
    const now = this.now()
    const wait = this.nextSlot - now
    this.nextSlot = Math.max(now, this.nextSlot) + interval
    if (wait > 0) await this.sleep(wait)
  }

  private error(failure: Failure, message: string): ProviderError {
    const status = failure.status !== undefined ? ` (HTTP ${failure.status})` : ''
    return new ProviderError(failure.kind, `${message}${status}`, {
      provider: this.options.provider,
      ...(failure.status !== undefined ? { status: failure.status } : {}),
      ...(failure.retryAfterMs !== undefined ? { retryAfterMs: failure.retryAfterMs } : {}),
      ...(failure.causeName ? { cause: { name: failure.causeName } } : {}),
    })
  }
}
