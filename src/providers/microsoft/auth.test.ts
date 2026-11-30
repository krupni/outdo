import {
  type AccountInfo,
  type AuthenticationResult,
  BrowserAuthError,
  InteractionRequiredAuthError,
  ServerError,
} from '@azure/msal-browser'
import { describe, expect, it } from 'vitest'
import { ProviderError } from '../../core/domain'
import { MicrosoftAuth, type MsalClient } from './auth'
import { toProviderError } from './errors'

const account = {
  homeAccountId: 'home-id.tenant-id',
  localAccountId: 'local-id',
  environment: 'login.microsoftonline.com',
  tenantId: 'tenant-id',
  username: 'anna@outlook.com',
  name: 'Anna',
} as AccountInfo

/** In-memory stand-in for MSAL's PublicClientApplication. */
class FakeMsal implements MsalClient {
  active: AccountInfo | null = null
  accounts: AccountInfo[] = []
  cleared = false
  loginResult: () => Promise<AuthenticationResult> = async () =>
    ({ account, accessToken: 'unused' }) as AuthenticationResult
  silentResult: () => Promise<AuthenticationResult> = async () =>
    ({ account, accessToken: 'TOKEN-123' }) as AuthenticationResult

  /** MSAL's "interaction in progress" flag left over from an interrupted sign-in. */
  staleInteraction = false
  redirectChecks = 0

  overrides = 0

  loginPopup = (request?: { overrideInteractionInProgress?: boolean }) => {
    if (request?.overrideInteractionInProgress) {
      this.overrides++
      this.staleInteraction = false
    }
    return this.staleInteraction
      ? Promise.reject(new BrowserAuthError('interaction_in_progress', ''))
      : this.loginResult()
  }
  /** Like MSAL: memoized, so only the first call can clear anything. */
  handleRedirectPromise = async () => {
    this.redirectChecks++
    if (this.redirectChecks === 1) this.staleInteraction = false
    return null
  }
  acquireTokenSilent = () => this.silentResult()
  getActiveAccount = () => this.active
  setActiveAccount = (next: AccountInfo | null) => {
    this.active = next
  }
  getAllAccounts = () => this.accounts
  clearCache = async () => {
    this.cleared = true
  }
}

async function rejection(promise: Promise<unknown>): Promise<ProviderError> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  )
  if (!(error instanceof ProviderError)) throw new Error('expected a ProviderError')
  return error
}

describe('MicrosoftAuth', () => {
  it('signs in with a popup and remembers the account (spec: successful sign-in)', async () => {
    const msal = new FakeMsal()
    const auth = new MicrosoftAuth(msal)
    expect(auth.currentAccount()).toBeUndefined()
    await expect(auth.signIn()).resolves.toEqual({
      id: 'home-id.tenant-id',
      label: 'anna@outlook.com',
    })
    expect(auth.currentAccount()?.label).toBe('anna@outlook.com')
  })

  it('restores the account after a reload in the same tab', () => {
    const msal = new FakeMsal()
    msal.accounts = [account]
    expect(new MicrosoftAuth(msal).currentAccount()?.id).toBe('home-id.tenant-id')
  })

  it('hands out tokens silently once signed in', async () => {
    const msal = new FakeMsal()
    const auth = new MicrosoftAuth(msal)
    await auth.signIn()
    await expect(auth.getAccessToken()).resolves.toBe('TOKEN-123')
  })

  it('asks for sign-in when there is no account or the session expired', async () => {
    const msal = new FakeMsal()
    const auth = new MicrosoftAuth(msal)
    expect(await rejection(auth.getAccessToken())).toMatchObject({
      kind: 'auth',
      reason: 'signInRequired',
    })

    await auth.signIn()
    msal.silentResult = async () => {
      throw new InteractionRequiredAuthError('interaction_required', '')
    }
    expect(await rejection(auth.getAccessToken())).toMatchObject({
      kind: 'auth',
      reason: 'signInRequired',
    })
  })

  it('forgets the account and tokens on disconnect (spec: disconnect)', async () => {
    const msal = new FakeMsal()
    const auth = new MicrosoftAuth(msal)
    await auth.signIn()
    await auth.signOut()
    expect(auth.currentAccount()).toBeUndefined()
    expect(msal.cleared).toBe(true)
  })

  it('maps a closed popup to "cancelled" (spec: consent declined or popup closed)', async () => {
    const msal = new FakeMsal()
    msal.loginResult = async () => {
      throw new BrowserAuthError('user_cancelled', '')
    }
    expect(await rejection(new MicrosoftAuth(msal).signIn())).toMatchObject({
      kind: 'auth',
      provider: 'microsoft',
      reason: 'cancelled',
    })
  })
})

describe('toProviderError (task 4.5)', () => {
  const server = (code: string, errorNo?: string) =>
    new ServerError(code, '', 'AADSTS…', '', errorNo)

  it.each([
    [new BrowserAuthError('user_cancelled', ''), 'cancelled'],
    [new BrowserAuthError('popup_window_error', ''), 'popupBlocked'],
    [new BrowserAuthError('empty_window_error', ''), 'popupBlocked'],
    [new BrowserAuthError('interaction_in_progress', ''), 'busy'],
    [server('access_denied', '65004'), 'consentDeclined'],
    [server('access_denied'), 'consentDeclined'],
    [server('invalid_request', '90094'), 'adminConsentRequired'],
    [server('invalid_grant', '65001'), 'adminConsentRequired'],
    [new InteractionRequiredAuthError('consent_required', ''), 'signInRequired'],
    [server('invalid_client', '700016'), 'unknown'],
    [new Error('something else'), 'unknown'],
  ])('%s → %s', (error, reason) => {
    expect(toProviderError(error)).toMatchObject({ kind: 'auth', provider: 'microsoft', reason })
  })

  it('reports a network failure as transient, not as an auth problem', () => {
    expect(toProviderError(new BrowserAuthError('no_network_connectivity', '')).kind).toBe(
      'transient',
    )
  })

  it('never copies MSAL text into the message', () => {
    const error = toProviderError(server('access_denied', '65004'))
    expect(error.message).not.toContain('AADSTS')
  })

  it('clears a stale "interaction in progress" flag and signs in (stale sign-in)', async () => {
    const msal = new FakeMsal()
    msal.staleInteraction = true
    const auth = new MicrosoftAuth(msal)
    await expect(auth.signIn()).resolves.toMatchObject({ label: 'anna@outlook.com' })
    expect(msal.overrides).toBe(1)
  })

  it('still reports busy while its own popup is open', async () => {
    const msal = new FakeMsal()
    let finish: (r: AuthenticationResult) => void = () => {}
    msal.loginResult = () => new Promise((resolve) => (finish = resolve))
    const auth = new MicrosoftAuth(msal)
    const first = auth.signIn()
    const second = await rejection(auth.signIn())
    expect(second.reason).toBe('busy')
    expect(msal.overrides).toBe(0)
    finish({ account, accessToken: 'x' } as AuthenticationResult)
    await first
  })
})
