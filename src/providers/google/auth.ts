import * as v from 'valibot'
import { type AuthFailureReason, ProviderError } from '../../core/domain'
import type { Account, AuthProvider } from '../../core/ports'
import { HttpClient, type TokenSource } from '../http/http-client'
import { Userinfo } from './dto'

/**
 * Google sign-in with Google Identity Services, token model (spec:
 * google-tasks-target; design: Google auth).
 * - No client secret and no refresh token: a short-lived access token from a
 *   popup, kept in memory only (gone on reload).
 * - Scopes: Google Tasks plus `openid email`; the email and the stable
 *   account id (`sub`) are read once from the OpenID userinfo endpoint.
 * - The GIS script is loaded on `prepare()`, never on first page load.
 * - On expiry `getAccessToken` throws `auth`, so the engine pauses for a
 *   reconnect (`signIn` again) without losing progress.
 */

export const GOOGLE_TASKS_SCOPE = 'https://www.googleapis.com/auth/tasks'
export const GOOGLE_SCOPES = ['openid', 'email', GOOGLE_TASKS_SCOPE] as const
export const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
export const GOOGLE_USERINFO_BASE_URL = 'https://openidconnect.googleapis.com/v1'

/** After this long without an answer from Google, an open popup is treated as gone. */
const STALE_POPUP_MS = 120_000

/** Disconnect does not wait longer than this for Google to confirm the revoke. */
const REVOKE_TIMEOUT_MS = 5000

/** Treat a token as expired a little early, so a request never starts with a dying token. */
const EXPIRY_MARGIN_MS = 60_000

export interface GisTokenResponse {
  access_token?: string
  expires_in?: number | string
  scope?: string
  error?: string
}

export interface GisTokenClient {
  requestAccessToken(overrides?: { prompt?: string; login_hint?: string }): void
}

/** The part of `google.accounts.oauth2` this adapter uses (tests pass a fake). */
export interface GisOAuth2 {
  initTokenClient(config: {
    client_id: string
    scope: string
    callback: (response: GisTokenResponse) => void
    error_callback?: (error: { type?: string }) => void
  }): GisTokenClient
  hasGrantedAllScopes(response: GisTokenResponse, first: string, ...rest: string[]): boolean
  revoke(accessToken: string, done?: () => void): void
}

export interface GoogleAuthOptions {
  clientId: string
  /** Loads GIS (once) and returns `google.accounts.oauth2`. */
  loadGis: () => Promise<GisOAuth2>
  /** Reads the userinfo document with the given token. */
  userinfo?: (accessToken: string) => Promise<unknown>
  now?: () => number
}

function failure(reason: AuthFailureReason, message: string): ProviderError {
  return new ProviderError('auth', message, { provider: 'google', reason })
}

export class GoogleAuth implements AuthProvider, TokenSource {
  readonly provider = 'google' as const
  private readonly options: GoogleAuthOptions
  private readonly now: () => number
  private gis: GisOAuth2 | undefined
  private loading: Promise<GisOAuth2> | undefined
  private token: { value: string; expiresAt: number } | undefined
  private account: Account | undefined
  private pending = false
  private pendingSince = 0
  /** Only the latest attempt may sign in; an older one answering late is discarded. */
  private attempt = 0

  constructor(options: GoogleAuthOptions) {
    this.options = options
    this.now = options.now ?? Date.now
  }

  async prepare(): Promise<void> {
    this.loading ??= this.options.loadGis().catch((error: unknown) => {
      this.loading = undefined // let a later click try again
      throw error
    })
    this.gis = await this.loading
  }

  currentAccount(): Account | undefined {
    return this.account
  }

  /** Popup sign-in; also the reconnect after the token expired. */
  async signIn(): Promise<Account> {
    // A popup Google never reported back on (closed while the page slept)
    // must not block sign-in forever.
    if (this.pending && this.now() - this.pendingSince < STALE_POPUP_MS) {
      throw failure('busy', 'Google sign-in already open')
    }
    this.pending = true
    this.pendingSince = this.now()
    const attempt = ++this.attempt
    const superseded = () => attempt !== this.attempt
    try {
      await this.prepare()
      const response = await this.requestToken()
      const value = response.access_token
      if (!value) throw failure('unknown', 'Google returned no access token')
      const gis = this.gis as GisOAuth2
      if (superseded()) {
        // A newer sign-in started meanwhile: this late answer must not take over.
        gis.revoke(value)
        throw failure('cancelled', 'Superseded Google sign-in')
      }
      if (!gis.hasGrantedAllScopes(response, GOOGLE_TASKS_SCOPE)) {
        gis.revoke(value)
        throw failure('consentDeclined', 'Google Tasks access was not granted')
      }
      let info: v.SafeParseResult<typeof Userinfo>
      try {
        info = v.safeParse(Userinfo, await (this.options.userinfo ?? readUserinfo)(value))
      } catch (error) {
        gis.revoke(value) // do not leave an unused token valid
        throw error
      }
      if (!info.success) {
        gis.revoke(value)
        throw failure('unknown', 'Unexpected Google userinfo response')
      }
      if (superseded()) {
        gis.revoke(value)
        throw failure('cancelled', 'Superseded Google sign-in')
      }
      this.token = { value, expiresAt: this.now() + seconds(response.expires_in) * 1000 }
      this.account = { id: info.output.sub, label: info.output.email ?? 'Google account' }
      return this.account
    } finally {
      if (!superseded()) this.pending = false
    }
  }

  /** Revokes the token with Google and forgets the account (spec: Disconnect). */
  async signOut(): Promise<void> {
    const token = this.token?.value
    this.token = undefined
    this.account = undefined
    if (token && this.gis) {
      const gis = this.gis
      // Revoke, but never let a failed or silent revoke block Disconnect.
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, REVOKE_TIMEOUT_MS)
        gis.revoke(token, () => {
          clearTimeout(timer)
          resolve()
        })
      })
    }
  }

  async getAccessToken(): Promise<string> {
    if (!this.token || this.now() >= this.token.expiresAt - EXPIRY_MARGIN_MS) {
      throw failure('signInRequired', 'Google token missing or expired')
    }
    return this.token.value
  }

  private requestToken(): Promise<GisTokenResponse> {
    const gis = this.gis as GisOAuth2
    return new Promise((resolve, reject) => {
      const client = gis.initTokenClient({
        client_id: this.options.clientId,
        scope: GOOGLE_SCOPES.join(' '),
        callback: (response) => {
          if (response.error) {
            reject(
              response.error === 'access_denied'
                ? failure('consentDeclined', 'Google access was denied')
                : failure('unknown', 'Google sign-in failed'),
            )
          } else resolve(response)
        },
        error_callback: (error) => {
          if (error.type === 'popup_closed') reject(failure('cancelled', 'Google popup closed'))
          else if (error.type === 'popup_failed_to_open') {
            reject(failure('popupBlocked', 'Google popup blocked'))
          } else reject(failure('unknown', 'Google sign-in failed'))
        },
      })
      // Reconnect: same account, no account chooser if consent is still valid.
      client.requestAccessToken(
        this.account ? { prompt: '', login_hint: this.account.id } : { prompt: 'select_account' },
      )
    })
  }
}

function seconds(value: number | string | undefined): number {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 3600
}

/** GET {userinfo}/userinfo with the fresh token, through the shared client (retries, safe errors). */
function readUserinfo(accessToken: string): Promise<unknown> {
  return new HttpClient({
    provider: 'google',
    baseUrl: GOOGLE_USERINFO_BASE_URL,
    tokens: { getAccessToken: async () => accessToken },
  }).get('/userinfo')
}

/** Adds the GIS script once and waits for `google.accounts.oauth2`. */
export function loadGisScript(doc: Document = document): Promise<GisOAuth2> {
  const ready = () =>
    (globalThis as { google?: { accounts?: { oauth2?: GisOAuth2 } } }).google?.accounts?.oauth2
  const existing = ready()
  if (existing) return Promise.resolve(existing)
  return new Promise((resolve, reject) => {
    const script = doc.createElement('script')
    script.src = GIS_SCRIPT_URL
    script.async = true
    script.onload = () => {
      const oauth2 = ready()
      if (oauth2) return resolve(oauth2)
      script.remove() // a retry adds a fresh one
      reject(new ProviderError('transient', 'Google sign-in did not load', { provider: 'google' }))
    }
    script.onerror = () => {
      script.remove()
      reject(
        new ProviderError('transient', 'Google sign-in is unreachable', { provider: 'google' }),
      )
    }
    doc.head.append(script)
  })
}
