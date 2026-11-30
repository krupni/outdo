import { type AuthFailureReason, ProviderError } from '@/core/domain'
import type { Account, AuthProvider } from '@/core/ports'

/** Microsoft sign-in without a popup, for UI tests. */
export class FakeMicrosoftAuth implements AuthProvider {
  readonly provider = 'microsoft' as const
  account: Account | undefined
  failWith: AuthFailureReason | 'network' | undefined

  constructor(account?: Account) {
    this.account = account
  }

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
    this.account = { id: 'a1', label: 'anna@example.com' }
    return this.account
  }

  async signOut() {
    this.account = undefined
  }
}

/** Google sign-in without GIS, for UI tests; `prepare` can be held or failed. */
export class FakeGoogleAuth implements AuthProvider {
  readonly provider = 'google' as const
  account: Account | undefined
  failWith: AuthFailureReason | undefined
  prepareCalls = 0
  prepareResult: Promise<void> = Promise.resolve()
  signOuts = 0
  /** Account the next sign-in picks (default: the same test account). */
  nextAccount: Account = { id: 'g-sub-1', label: 'anna.g@example.com' }

  currentAccount() {
    return this.account
  }

  prepare() {
    this.prepareCalls++
    return this.prepareResult
  }

  async signIn() {
    if (this.failWith) {
      throw new ProviderError('auth', 'failed', { provider: 'google', reason: this.failWith })
    }
    this.account = { ...this.nextAccount }
    return this.account
  }

  async signOut() {
    this.signOuts++
    this.account = undefined
  }
}
