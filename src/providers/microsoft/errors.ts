import { BrowserAuthError, InteractionRequiredAuthError, ServerError } from '@azure/msal-browser'
import { type AuthFailureReason, ProviderError } from '../../core/domain'

/**
 * Maps MSAL errors to ProviderError (task 4.5). MSAL 5 messages are generic
 * links, so we branch on `errorCode` and the Entra error number (AADSTS…).
 * The resulting message is ours; MSAL details are not kept.
 */

/** AADSTS numbers: https://learn.microsoft.com/entra/identity-platform/reference-error-codes */
const USER_DECLINED_CONSENT = new Set(['65004'])
const ADMIN_CONSENT_REQUIRED = new Set(['65001', '90094', '90095'])
const NETWORK_CODES = new Set([
  'no_network_connectivity',
  'network_error',
  'endpoints_resolution_error',
])

function reasonFor(error: unknown): AuthFailureReason | 'network' {
  if (error instanceof InteractionRequiredAuthError) return 'signInRequired'
  if (error instanceof ServerError) {
    const number = error.errorNo ?? ''
    if (USER_DECLINED_CONSENT.has(number)) return 'consentDeclined'
    if (ADMIN_CONSENT_REQUIRED.has(number)) return 'adminConsentRequired'
    if (error.errorCode === 'access_denied') return 'consentDeclined'
    return 'unknown'
  }
  if (error instanceof BrowserAuthError) {
    switch (error.errorCode) {
      case 'user_cancelled':
        return 'cancelled'
      case 'popup_window_error':
      case 'empty_window_error':
        return 'popupBlocked'
      case 'interaction_in_progress':
        return 'busy'
    }
    if (NETWORK_CODES.has(error.errorCode)) return 'network'
  }
  return 'unknown'
}

export function toProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderError) return error
  const reason = reasonFor(error)
  if (reason === 'network') {
    return new ProviderError('transient', 'Microsoft sign-in is unreachable', {
      provider: 'microsoft',
    })
  }
  return new ProviderError('auth', `Microsoft sign-in failed: ${reason}`, {
    provider: 'microsoft',
    reason,
  })
}
