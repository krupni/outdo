import { describe, expect, it, vi } from 'vitest'
import { ProviderError } from '../../core/domain'
import {
  type GisOAuth2,
  type GisTokenResponse,
  GOOGLE_SCOPES,
  GOOGLE_TASKS_SCOPE,
  GoogleAuth,
} from './auth'

type Answer = { response: GisTokenResponse } | { error: { type?: string } }

/** In-memory stand-in for google.accounts.oauth2. */
class FakeGis implements GisOAuth2 {
  answer: Answer = {
    response: { access_token: 'TOKEN-1', expires_in: 3599, scope: GOOGLE_SCOPES.join(' ') },
  }
  configs: { client_id: string; scope: string }[] = []
  requests: ({ prompt?: string; login_hint?: string } | undefined)[] = []
  revoked: string[] = []

  initTokenClient(config: Parameters<GisOAuth2['initTokenClient']>[0]) {
    this.configs.push({ client_id: config.client_id, scope: config.scope })
    return {
      requestAccessToken: (overrides?: { prompt?: string; login_hint?: string }) => {
        this.requests.push(overrides)
        const answer = this.answer
        queueMicrotask(() =>
          'response' in answer
            ? config.callback(answer.response)
            : config.error_callback?.(answer.error),
        )
      },
    }
  }

  hasGrantedAllScopes(response: GisTokenResponse, first: string, ...rest: string[]) {
    const granted = new Set((response.scope ?? '').split(' '))
    return [first, ...rest].every((s) => granted.has(s))
  }

  revoke(token: string, done?: () => void) {
    this.revoked.push(token)
    done?.()
  }
}

function setup(now = { t: 1_000_000 }) {
  const gis = new FakeGis()
  const loadGis = vi.fn(async () => gis)
  const userinfo = vi.fn(
    async (_token: string): Promise<unknown> => ({
      sub: '1092',
      email: 'anna@example.com',
    }),
  )
  const auth = new GoogleAuth({ clientId: 'client-1', loadGis, userinfo, now: () => now.t })
  return { auth, gis, loadGis, userinfo, now }
}

const reason = (error: unknown) => (error as ProviderError).reason

describe('GoogleAuth (task 5.1)', () => {
  it('loads GIS only on prepare or sign-in, once', async () => {
    const { auth, loadGis } = setup()
    expect(loadGis).not.toHaveBeenCalled()
    await Promise.all([auth.prepare(), auth.prepare()])
    await auth.signIn()
    expect(loadGis).toHaveBeenCalledTimes(1)
  })

  it('signs in with Tasks + openid email and shows the email (spec: successful sign-in)', async () => {
    const { auth, gis, userinfo } = setup()
    const account = await auth.signIn()
    expect(account).toEqual({ id: '1092', label: 'anna@example.com' })
    expect(auth.currentAccount()).toEqual(account)
    expect(gis.configs[0]).toEqual({
      client_id: 'client-1',
      scope: `openid email ${GOOGLE_TASKS_SCOPE}`,
    })
    expect(gis.requests[0]).toEqual({ prompt: 'select_account' })
    expect(userinfo).toHaveBeenCalledWith('TOKEN-1')
    await expect(auth.getAccessToken()).resolves.toBe('TOKEN-1')
  })

  it('refuses and revokes when the Tasks permission was unticked (spec: access not granted)', async () => {
    const { auth, gis } = setup()
    gis.answer = { response: { access_token: 'TOKEN-2', scope: 'openid email' } }
    const error = await auth.signIn().catch((e: unknown) => e)
    expect(error).toMatchObject({ kind: 'auth', reason: 'consentDeclined' })
    expect(gis.revoked).toEqual(['TOKEN-2'])
    expect(auth.currentAccount()).toBeUndefined()
  })

  it.each([
    [{ error: { type: 'popup_closed' } }, 'cancelled'],
    [{ error: { type: 'popup_failed_to_open' } }, 'popupBlocked'],
    [{ response: { error: 'access_denied' } }, 'consentDeclined'],
    [{ error: { type: 'unknown' } }, 'unknown'],
  ] as [Answer, string][])('maps %j to %s', async (answer, expected) => {
    const { auth, gis } = setup()
    gis.answer = answer
    expect(reason(await auth.signIn().catch((e: unknown) => e))).toBe(expected)
  })

  it('rejects a second popup while one is open', async () => {
    const { auth } = setup()
    const first = auth.signIn()
    expect(reason(await auth.signIn().catch((e: unknown) => e))).toBe('busy')
    await first
  })

  it('lets a new sign-in start after two minutes, and a late answer from the old popup cannot take over', async () => {
    const { auth, gis, now } = setup()
    // Hold every popup until the test answers it.
    const answers: ((r: GisTokenResponse) => void)[] = []
    gis.initTokenClient = (config) => ({
      requestAccessToken: () => void answers.push(config.callback),
    })
    const first = auth.signIn().catch((e: unknown) => e)
    await vi.waitFor(() => expect(answers).toHaveLength(1))
    expect(reason(await auth.signIn().catch((e: unknown) => e))).toBe('busy')

    now.t += 120_000
    const second = auth.signIn()
    await vi.waitFor(() => expect(answers).toHaveLength(2))
    answers[1]?.({ access_token: 'NEW', expires_in: 3599, scope: GOOGLE_SCOPES.join(' ') })
    await expect(second).resolves.toEqual({ id: '1092', label: 'anna@example.com' })

    // The old popup answers late, as a different account would.
    answers[0]?.({ access_token: 'OLD', expires_in: 3599, scope: GOOGLE_SCOPES.join(' ') })
    expect(await first).toMatchObject({ kind: 'auth', reason: 'cancelled' })
    expect(gis.revoked).toContain('OLD')
    await expect(auth.getAccessToken()).resolves.toBe('NEW')
  })

  it('asks for a reconnect when the token expires, then reconnects without the chooser (spec: token expired)', async () => {
    const { auth, gis, now } = setup()
    await auth.signIn()
    now.t += 3599_000 - 30_000 // inside the safety margin
    const error = await auth.getAccessToken().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ProviderError)
    expect(error).toMatchObject({ kind: 'auth', reason: 'signInRequired', provider: 'google' })

    gis.answer = {
      response: { access_token: 'TOKEN-3', expires_in: '3599', scope: GOOGLE_SCOPES.join(' ') },
    }
    await auth.signIn()
    expect(gis.requests[1]).toEqual({ prompt: '', login_hint: '1092' })
    await expect(auth.getAccessToken()).resolves.toBe('TOKEN-3')
  })

  it('revokes the token and forgets the account on disconnect (spec: disconnect)', async () => {
    const { auth, gis } = setup()
    await auth.signIn()
    await auth.signOut()
    expect(gis.revoked).toEqual(['TOKEN-1'])
    expect(auth.currentAccount()).toBeUndefined()
    await expect(auth.getAccessToken()).rejects.toMatchObject({ kind: 'auth' })
  })

  it('fails without exposing the body when userinfo is malformed', async () => {
    const { auth, userinfo } = setup()
    userinfo.mockResolvedValueOnce({ email: 'SECRET' })
    const error = await auth.signIn().catch((e: unknown) => e)
    expect(error).toMatchObject({ kind: 'auth', reason: 'unknown' })
    expect(String((error as Error).message)).not.toContain('SECRET')
    expect(auth.currentAccount()).toBeUndefined()
  })

  it('lets a later click retry when GIS failed to load', async () => {
    const gis = new FakeGis()
    let fail = true
    const auth = new GoogleAuth({
      clientId: 'c',
      loadGis: async () => {
        if (fail) throw new ProviderError('transient', 'down', { provider: 'google' })
        return gis
      },
      userinfo: async () => ({ sub: 's' }),
    })
    await expect(auth.prepare()).rejects.toMatchObject({ kind: 'transient' })
    fail = false
    await expect(auth.signIn()).resolves.toEqual({ id: 's', label: 'Google account' })
  })

  it('revokes the fresh token when userinfo fails', async () => {
    const { auth, gis, userinfo } = setup()
    userinfo.mockRejectedValueOnce(new ProviderError('transient', 'down', { provider: 'google' }))
    await expect(auth.signIn()).rejects.toMatchObject({ kind: 'transient' })
    expect(gis.revoked).toEqual(['TOKEN-1'])
  })

  it('does not hang on disconnect when Google never confirms the revoke', async () => {
    vi.useFakeTimers()
    try {
      const { auth, gis } = setup()
      await auth.signIn()
      gis.revoke = (token: string) => void gis.revoked.push(token) // no callback
      const done = auth.signOut()
      await vi.advanceTimersByTimeAsync(5000)
      await expect(done).resolves.toBeUndefined()
      expect(auth.currentAccount()).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})
