import { isProviderError, type Provider, type ProviderErrorKind } from '../domain'

/** Structured on purpose: no provider message text (it may quote content). */
export interface ItemError {
  kind: ProviderErrorKind | 'unexpected'
  provider?: Provider
  status?: number
}

export function toItemError(error: unknown): ItemError {
  if (!isProviderError(error)) return { kind: 'unexpected' }
  return {
    kind: error.kind,
    provider: error.provider,
    ...(error.status !== undefined ? { status: error.status } : {}),
  }
}
