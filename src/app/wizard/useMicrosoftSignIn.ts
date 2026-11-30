import { useState } from 'react'
import { isProviderError } from '@/core/domain'
import type { Account, AuthProvider } from '@/core/ports'
import type { strings } from '../strings'

export type SignInError = keyof typeof strings.authErrors

function errorKey(error: unknown): SignInError {
  if (!isProviderError(error)) return 'unknown'
  if (error.kind === 'transient') return 'network'
  return error.reason ?? 'unknown'
}

/**
 * Microsoft sign-in and sign-out with a busy flag and a user-facing error
 * (spec: microsoft-todo-source "Microsoft sign-in"). Used by the start page
 * and the account bar; the wizard owns the account itself.
 */
export function useMicrosoftSignIn(
  auth: AuthProvider | undefined,
  onAccountChange: (account: Account | undefined) => void,
) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<SignInError>()

  const connect = async () => {
    if (!auth || busy) return
    setBusy(true)
    setError(undefined)
    try {
      onAccountChange(await auth.signIn())
    } catch (e) {
      setError(errorKey(e))
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    if (!auth) return
    try {
      await auth.signOut()
    } finally {
      // Forget the account here even if the provider failed to sign out.
      onAccountChange(undefined)
    }
  }

  return { busy, error, connect, disconnect }
}
