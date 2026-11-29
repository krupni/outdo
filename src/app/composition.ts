/**
 * Composition root (ADR 0003): the only place in the UI that imports
 * adapters. It builds them from build-time config and hands the UI nothing
 * but ports. Tests render the UI with fakes instead.
 */
import type { AuthProvider } from '@/core/ports'
import { createMicrosoftAuth } from '@/providers/microsoft/auth'

export interface Services {
  /** Undefined when no Microsoft client ID is configured. */
  microsoft?: AuthProvider
}

/** URL of the MSAL redirect bridge page, under the app's base path. */
export function redirectBridgeUrl(
  base = import.meta.env.BASE_URL,
  origin = window.location.origin,
) {
  return new URL(`${base}redirect.html`, origin).href
}

export async function createServices(): Promise<Services> {
  const clientId = import.meta.env.VITE_MS_CLIENT_ID
  if (!clientId) return {}
  const microsoft = await createMicrosoftAuth({ clientId, redirectUri: redirectBridgeUrl() })
  return { microsoft }
}
