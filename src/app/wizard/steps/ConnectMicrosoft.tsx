import { LogOut, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { isProviderError } from '@/core/domain'
import type { Account, AuthProvider } from '@/core/ports'
import { strings } from '../../strings'

type ErrorKey = keyof typeof strings.authErrors

function errorKey(error: unknown): ErrorKey {
  if (!isProviderError(error)) return 'unknown'
  if (error.kind === 'transient') return 'network'
  return error.reason ?? 'unknown'
}

/** Step 1: connect Microsoft (spec: microsoft-todo-source "Microsoft sign-in"). */
export function ConnectMicrosoft({ auth }: { auth: AuthProvider | undefined }) {
  const [account, setAccount] = useState<Account | undefined>(() => auth?.currentAccount())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorKey>()
  const t = strings.microsoft

  const connect = async () => {
    if (!auth) return
    setBusy(true)
    setError(undefined)
    try {
      setAccount(await auth.signIn())
    } catch (e) {
      setError(errorKey(e))
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    if (!auth) return
    await auth.signOut()
    setAccount(undefined)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <CardDescription>{t.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!auth && (
          <Alert>
            <AlertDescription>{t.notConfigured}</AlertDescription>
          </Alert>
        )}
        {auth && account && (
          <div className="flex items-center justify-between gap-4">
            <p className="flex items-center gap-2 text-sm">
              <ShieldCheck aria-hidden className="text-primary size-4" />
              {t.connectedAs} <strong>{account.label}</strong>
            </p>
            <Button variant="ghost" size="sm" onClick={() => void disconnect()}>
              <LogOut aria-hidden className="size-4" />
              {t.disconnect}
            </Button>
          </div>
        )}
        {auth && !account && (
          <Button className="self-start" disabled={busy} onClick={() => void connect()}>
            {busy ? t.connecting : t.connect}
          </Button>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{strings.authErrors[error]}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
