/**
 * Composition root (ADR 0003): the only place in the UI that imports
 * adapters. It builds them from build-time config and hands the UI nothing
 * but ports. Tests render the UI with fakes instead.
 */
import type { AuthProvider, Clock, JournalStore, SourceReader, TargetWriter } from '@/core/ports'
import { GoogleAuth, loadGisScript } from '@/providers/google/auth'
import {
  GOOGLE_MIN_INTERVAL_MS,
  GOOGLE_TASKS_BASE_URL,
  GoogleTasksWriter,
} from '@/providers/google/writer'
import { HttpClient, type TokenSource, type WaitInfo } from '@/providers/http/http-client'
import { createMicrosoftAuth } from '@/providers/microsoft/auth'
import { GRAPH_BASE_URL, GraphReader } from '@/providers/microsoft/reader'
import { LocalStorageJournal } from '@/providers/storage/local-storage-journal'
import { MemoryJournal } from '@/providers/storage/memory-journal'
import { WaitNotices } from './waits'

export interface Services {
  /** Undefined when no Microsoft client ID is configured. */
  microsoft?: AuthProvider
  /** Reads Microsoft To Do once signed in; undefined without a client ID. */
  todoReader?: SourceReader
  /** Google sign-in; undefined without a Google client ID (Google Tasks then shows "not available yet"). */
  google?: AuthProvider
  /** Writes to Google Tasks once signed in to Google. */
  tasksWriter?: TargetWriter
  /** Resume journal (ADR 0008): localStorage, or memory when the browser blocks it. */
  journal?: JournalStore
  clock?: Clock
  /** "Waiting before trying again" notices from the HTTP clients. */
  waits?: WaitNotices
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
    ...(auth.prepare ? { prepare: () => auth.prepare?.() ?? Promise.resolve() } : {}),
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
  onWait?: (info: WaitInfo) => void,
): Required<Pick<Services, 'microsoft' | 'todoReader'>> {
  const graph = new HttpClient({
    provider: 'microsoft',
    baseUrl: GRAPH_BASE_URL,
    tokens: auth,
    ...(onWait ? { onWait } : {}),
  })
  return { microsoft: authOnly(auth), todoReader: new GraphReader(graph) }
}

/**
 * Ports for a Google auth adapter: the token goes to the Tasks HTTP client
 * only (paced, ADR 0011 write rules); the UI gets `authOnly`.
 */
export function googleServices(
  auth: AuthProvider & TokenSource,
  onWait?: (info: WaitInfo) => void,
): Required<Pick<Services, 'google' | 'tasksWriter'>> {
  const tasks = new HttpClient({
    provider: 'google',
    baseUrl: GOOGLE_TASKS_BASE_URL,
    tokens: auth,
    minIntervalMs: GOOGLE_MIN_INTERVAL_MS,
    ...(onWait ? { onWait } : {}),
  })
  return { google: authOnly(auth), tasksWriter: new GoogleTasksWriter(tasks) }
}

export async function createServices(): Promise<Services> {
  const clientId = import.meta.env.VITE_MS_CLIENT_ID
  if (!clientId) return {}
  const waits = new WaitNotices()
  const onWait = (info: WaitInfo) => waits.report(info)
  const microsoft = await createMicrosoftAuth({ clientId, redirectUri: redirectBridgeUrl() })
  const services: Services = { ...microsoftServices(microsoft, onWait), waits }

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  if (googleClientId) {
    // The GIS script is loaded on prepare(), when the user opens the Google step.
    const google = new GoogleAuth({ clientId: googleClientId, loadGis: () => loadGisScript() })
    Object.assign(services, googleServices(google, onWait))
  }
  const storage = globalThis.localStorage as Storage | undefined
  services.journal = LocalStorageJournal.isAvailable(storage)
    ? new LocalStorageJournal(storage)
    : new MemoryJournal()
  services.clock = { now: () => Date.now() }
  return services
}
