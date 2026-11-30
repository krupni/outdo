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
