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

/** Why sign-in failed, so the UI can explain it (spec: microsoft-todo-source). */
export type AuthFailureReason =
  | 'cancelled'
  | 'popupBlocked'
  | 'busy'
  | 'consentDeclined'
  | 'adminConsentRequired'
  | 'signInRequired'
  | 'unknown'

export interface ProviderErrorOptions {
  provider: Provider
  status?: number
  retryAfterMs?: number
  /** For `auth` errors: why, in UI terms. */
  reason?: AuthFailureReason
  cause?: unknown
}

export class ProviderError extends Error {
  override readonly name = 'ProviderError'
  readonly kind: ProviderErrorKind
  readonly provider: Provider
  readonly status: number | undefined
  readonly retryAfterMs: number | undefined
  readonly reason: AuthFailureReason | undefined

  constructor(kind: ProviderErrorKind, message: string, options: ProviderErrorOptions) {
    super(message, { cause: options.cause })
    this.kind = kind
    this.provider = options.provider
    this.status = options.status
    this.retryAfterMs = options.retryAfterMs
    this.reason = options.reason
  }

  /** Worth retrying automatically (the engine may still give up after a limit). */
  get retryable(): boolean {
    return this.kind === 'throttled' || this.kind === 'transient'
  }
}

export function isProviderError(error: unknown): error is ProviderError {
  return error instanceof ProviderError
}
