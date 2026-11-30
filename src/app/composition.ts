/**
 * Composition root (ADR 0003): the only place in the UI that imports
 * adapters. It builds them from build-time config and hands the UI nothing
 * but ports. Tests render the UI with fakes instead.
 */
import type { AuthProvider, SourceReader } from '@/core/ports'
import { HttpClient, type TokenSource } from '@/providers/http/http-client'
import { createMicrosoftAuth } from '@/providers/microsoft/auth'
import { GRAPH_BASE_URL, GraphReader } from '@/providers/microsoft/reader'

export interface Services {
  /** Undefined when no Microsoft client ID is configured. */
  microsoft?: AuthProvider
  /** Reads Microsoft To Do once signed in; undefined without a client ID. */
  todoReader?: SourceReader
  /**
   * Google sign-in. Not wired yet (add-todo-to-google-tasks-migration); while
   * undefined, the UI shows Google Tasks as "not available yet". Wire it as
   * `authOnly(adapter)`: the token goes to the Tasks HTTP client only.
   */
  google?: AuthProvider
}

/** URL of the MSAL redirect bridge page, under the app's base path. */
export function redirectBridgeUrl(
  base = import.meta.env.BASE_URL,
  origin = window.location.origin,
) {
  return new URL(`${base}redirect.html`, origin).href
}

/** Exposes only the AuthProvider methods of an adapter that also holds tokens. */
export function authOnly(auth: AuthProvider): AuthProvider {
  return {
    provider: auth.provider,
    signIn: () => auth.signIn(),
    signOut: () => auth.signOut(),
    currentAccount: () => auth.currentAccount(),
  }
}

/**
 * Ports for a Microsoft auth adapter. The token goes to the Graph client only
 * (TokenSource); the UI gets a narrow object without getAccessToken, so not
 * even a cast can reach it. Separate from createServices so the privacy flow
 * test can run the real Graph client against a stubbed fetch.
 */
export function microsoftServices(
  auth: AuthProvider & TokenSource,
): Required<Pick<Services, 'microsoft' | 'todoReader'>> {
  const graph = new HttpClient({
    provider: 'microsoft',
    baseUrl: GRAPH_BASE_URL,
    tokens: auth,
  })
  return { microsoft: authOnly(auth), todoReader: new GraphReader(graph) }
}

export async function createServices(): Promise<Services> {
  const clientId = import.meta.env.VITE_MS_CLIENT_ID
  if (!clientId) return {}
  const microsoft = await createMicrosoftAuth({ clientId, redirectUri: redirectBridgeUrl() })
  return microsoftServices(microsoft)
}
