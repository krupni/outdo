import {
  type AccountInfo,
  BrowserAuthError,
  BrowserCacheLocation,
  type IPublicClientApplication,
  PublicClientApplication,
} from '@azure/msal-browser'
import { ProviderError } from '../../core/domain'
import type { Account, AuthProvider } from '../../core/ports'
import type { TokenSource } from '../http/http-client'
import { toProviderError } from './errors'

/**
 * Microsoft sign-in with MSAL 5 (spec: microsoft-todo-source; design: auth).
 * - Authority `common`: personal and work/school accounts.
 * - Read-only: the only API scope is Tasks.Read (MSAL adds openid/profile).
 * - Popup flow through the redirect bridge page (`redirect.html`), so the
 *   wizard state in memory survives sign-in.
 * - Tokens live in MSAL's sessionStorage cache and are gone when the tab
 *   closes; they leave this module only through `getAccessToken()`, which
 *   is wired to the Graph HTTP client alone.
 */

export const MICROSOFT_SCOPES = ['Tasks.Read'] as const
export const MICROSOFT_AUTHORITY = 'https://login.microsoftonline.com/common'

/** The subset of MSAL this adapter uses (lets tests pass a fake). */
export type MsalClient = Pick<
  IPublicClientApplication,
  | 'loginPopup'
  | 'acquireTokenSilent'
  | 'getActiveAccount'
  | 'setActiveAccount'
  | 'getAllAccounts'
  | 'clearCache'
  | 'handleRedirectPromise'
>

/**
 * MSAL keeps an "interaction in progress" flag in sessionStorage. A sign-in
 * that was interrupted (reload or crash while the popup was open) leaves it
 * behind, and every later sign-in in this tab fails with
 * `interaction_in_progress`. On startup, `handleRedirectPromise()` without a
 * redirect response clears it (MSAL memoizes the call, so it only helps once).
 */
async function clearStaleInteraction(msal: MsalClient): Promise<void> {
  try {
    await msal.handleRedirectPromise()
  } catch {
    // Nothing to recover; the next sign-in reports its own error.
  }
}

const isInteractionInProgress = (error: unknown) =>
  error instanceof BrowserAuthError && error.errorCode === 'interaction_in_progress'

function toAccount(info: AccountInfo): Account {
  return { id: info.homeAccountId, label: info.username || info.name || 'Microsoft account' }
}

export class MicrosoftAuth implements AuthProvider, TokenSource {
  readonly provider = 'microsoft' as const
  private readonly msal: MsalClient
  private pending = false

  constructor(msal: MsalClient) {
    this.msal = msal
    // Restore the account after a reload within the same tab.
    if (!msal.getActiveAccount()) {
      const [first] = msal.getAllAccounts()
      if (first) msal.setActiveAccount(first)
    }
  }

  currentAccount(): Account | undefined {
    const active = this.msal.getActiveAccount()
    return active ? toAccount(active) : undefined
  }

  async signIn(): Promise<Account> {
    // Only OutDo's own open popup counts as "busy"; MSAL's flag can be stale.
    if (this.pending) {
      throw new ProviderError('auth', 'Microsoft sign-in already open', {
        provider: 'microsoft',
        reason: 'busy',
      })
    }
    this.pending = true
    try {
      const result = await this.popup()
      if (!result.account)
        throw new ProviderError('auth', 'No account returned', {
          provider: 'microsoft',
          reason: 'unknown',
        })
      this.msal.setActiveAccount(result.account)
      return toAccount(result.account)
    } catch (error) {
      throw toProviderError(error)
    } finally {
      this.pending = false
    }
  }

  /**
   * Opens the popup. If MSAL still reports an interaction in progress while
   * OutDo has none of its own open, the flag is stale: retry once with
   * MSAL's `overrideInteractionInProgress`, which clears it.
   */
  private async popup() {
    const request = { scopes: [...MICROSOFT_SCOPES], prompt: 'select_account' }
    try {
      return await this.msal.loginPopup(request)
    } catch (error) {
      if (!isInteractionInProgress(error)) throw error
      return this.msal.loginPopup({ ...request, overrideInteractionInProgress: true })
    }
  }

  /** Forgets the account and its tokens in this browser (spec: Disconnect). */
  async signOut(): Promise<void> {
    const account = this.msal.getActiveAccount()
    this.msal.setActiveAccount(null)
    await this.msal.clearCache(account ? { account } : undefined)
  }

  async getAccessToken(): Promise<string> {
    const account = this.msal.getActiveAccount()
    if (!account) {
      throw new ProviderError('auth', 'Not signed in to Microsoft', {
        provider: 'microsoft',
        reason: 'signInRequired',
      })
    }
    try {
      const result = await this.msal.acquireTokenSilent({ scopes: [...MICROSOFT_SCOPES], account })
      return result.accessToken
    } catch (error) {
      throw toProviderError(error)
    }
  }
}

export interface MicrosoftAuthConfig {
  clientId: string
  /** Absolute URL of redirect.html, registered as an SPA redirect URI in Entra. */
  redirectUri: string
}

/** Creates and initializes MSAL; call once at startup (composition root). */
export async function createMicrosoftAuth(config: MicrosoftAuthConfig): Promise<MicrosoftAuth> {
  const msal = new PublicClientApplication({
    auth: {
      clientId: config.clientId,
      authority: MICROSOFT_AUTHORITY,
      redirectUri: config.redirectUri,
    },
    cache: { cacheLocation: BrowserCacheLocation.SessionStorage },
  })
  await msal.initialize()
  // A sign-in interrupted earlier in this tab must not block the next one.
  await clearStaleInteraction(msal)
  return new MicrosoftAuth(msal)
}
