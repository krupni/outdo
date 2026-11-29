/**
 * How a provider call failed, from the engine's point of view (ADR 0007).
 * - auth: token missing, expired or revoked; the user must reconnect.
 * - throttled: rate limited; retry after `retryAfterMs` if given.
 * - transient: network error or 5xx; retry with backoff.
 * - permanent: the request itself is wrong (4xx); retrying will not help.
 *
 * `message` is for developers and must never contain a response body, URL,
 * token or task content: the UI shows its own text based on `kind`.
 */
export type ProviderErrorKind = 'auth' | 'throttled' | 'transient' | 'permanent'

export type Provider = 'microsoft' | 'google'

export interface ProviderErrorOptions {
  provider: Provider
  status?: number
  retryAfterMs?: number
  cause?: unknown
}

export class ProviderError extends Error {
  override readonly name = 'ProviderError'
  readonly kind: ProviderErrorKind
  readonly provider: Provider
  readonly status: number | undefined
  readonly retryAfterMs: number | undefined

  constructor(kind: ProviderErrorKind, message: string, options: ProviderErrorOptions) {
    super(message, { cause: options.cause })
    this.kind = kind
    this.provider = options.provider
    this.status = options.status
    this.retryAfterMs = options.retryAfterMs
  }

  /** Worth retrying automatically (the engine may still give up after a limit). */
  get retryable(): boolean {
    return this.kind === 'throttled' || this.kind === 'transient'
  }
}

export function isProviderError(error: unknown): error is ProviderError {
  return error instanceof ProviderError
}
