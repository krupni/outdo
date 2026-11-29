import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { type AuthFailureReason, ProviderError } from '@/core/domain'
import type { Account, AuthProvider } from '@/core/ports'
import { strings } from '../../strings'
import { ConnectMicrosoft } from './ConnectMicrosoft'

class FakeAuth implements AuthProvider {
  readonly provider = 'microsoft' as const
  account: Account | undefined
  failWith: AuthFailureReason | 'network' | undefined

  currentAccount() {
    return this.account
  }
  async signIn() {
    if (this.failWith === 'network') {
      throw new ProviderError('transient', 'offline', { provider: 'microsoft' })
    }
    if (this.failWith) {
      throw new ProviderError('auth', 'failed', { provider: 'microsoft', reason: this.failWith })
    }
    this.account = { id: 'a1', label: 'anna@outlook.com' }
    return this.account
  }
  async signOut() {
    this.account = undefined
  }
}

const t = strings.microsoft

/** The wizard owns the account; this harness plays that role. */
function Harness({ auth }: { auth: AuthProvider | undefined }) {
  const [account, setAccount] = useState<Account | undefined>(() => auth?.currentAccount())
  return <ConnectMicrosoft auth={auth} account={account} onAccountChange={setAccount} />
}

describe('ConnectMicrosoft', () => {
  it('connects and shows the account (spec: successful sign-in)', async () => {
    render(<Harness auth={new FakeAuth()} />)
    await userEvent.click(screen.getByRole('button', { name: t.connect }))
    expect(await screen.findByText('anna@outlook.com')).toBeInTheDocument()
  })

  it('disconnects (spec: disconnect)', async () => {
    const auth = new FakeAuth()
    auth.account = { id: 'a1', label: 'anna@outlook.com' }
    render(<Harness auth={auth} />)
    await userEvent.click(screen.getByRole('button', { name: t.disconnect }))
    expect(await screen.findByRole('button', { name: t.connect })).toBeInTheDocument()
  })

  it.each<[AuthFailureReason | 'network', string]>([
    ['cancelled', strings.authErrors.cancelled],
    ['adminConsentRequired', strings.authErrors.adminConsentRequired],
    ['popupBlocked', strings.authErrors.popupBlocked],
    ['network', strings.authErrors.network],
  ])('explains a %s failure and stays on the step', async (reason, message) => {
    const auth = new FakeAuth()
    auth.failWith = reason
    render(<Harness auth={auth} />)
    await userEvent.click(screen.getByRole('button', { name: t.connect }))
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.connect })).toBeEnabled()
  })

  it('says when sign-in is not configured', () => {
    render(<Harness auth={undefined} />)
    expect(screen.getByText(t.notConfigured)).toBeInTheDocument()
  })
})
