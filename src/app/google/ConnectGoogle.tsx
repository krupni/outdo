import { ArrowLeft, ArrowRight, LoaderCircle, LogOut, ShieldCheck } from 'lucide-react'
import { type RefObject, useEffect, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { isProviderError } from '@/core/domain'
import type { ItemError } from '@/core/engine'
import type { Account } from '@/core/ports'
import { useServices } from '../services'
import { strings } from '../strings'

const t = strings.connectGoogle

type ErrorKey = keyof typeof strings.authErrors | 'tasksRequired' | 'googleNetwork'

function errorKey(error: unknown): ErrorKey {
  if (!isProviderError(error)) return 'unknown'
  if (error.kind === 'transient') return 'googleNetwork'
  // Unticked Tasks permission or denied consent (spec: access not granted).
  if (error.reason === 'consentDeclined') return 'tasksRequired'
  return error.reason ?? 'unknown'
}

interface ConnectGoogleProps {
  account: Account | undefined
  onAccountChange: (account: Account | undefined) => void
  onContinue: (account: Account) => void
  onBack: () => void
  /** Why reading the existing Google lists failed, if it did. */
  listsFailed?: ItemError | undefined
  /** The review is being prepared (Continue is disabled meanwhile). */
  continuing?: boolean
  headingRef?: RefObject<HTMLHeadingElement | null>
}

/** First Google step (spec: google-tasks-target "Google sign-in with Tasks access"). */
export function ConnectGoogle(props: ConnectGoogleProps) {
  const { google } = useServices()
  const [ready, setReady] = useState(!google?.prepare)
  const [loadFailed, setLoadFailed] = useState(false)
  /** Bumped by "Try again" so the loading effect runs again. */
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorKey>()

  // Load Google's sign-in script now, so the popup opens right on the click.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` re-runs the load after "Try again"
  useEffect(() => {
    if (!google?.prepare || ready) return
    let alive = true
    google.prepare().then(
      () => alive && setReady(true),
      () => alive && setLoadFailed(true),
    )
    return () => {
      alive = false
    }
  }, [google, ready, attempt])

  const connect = async () => {
    if (!google) return
    setBusy(true)
    setError(undefined)
    try {
      props.onAccountChange(await google.signIn())
    } catch (e) {
      setError(errorKey(e))
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    try {
      await google?.signOut()
    } finally {
      props.onAccountChange(undefined)
    }
  }

  const retryLoad = () => {
    setLoadFailed(false)
    setReady(false)
    setAttempt((n) => n + 1)
  }

  return (
    <Card>
      <CardHeader>
        <h1
          ref={props.headingRef}
          tabIndex={-1}
          className="text-xl font-semibold tracking-tight outline-none"
        >
          {t.title}
        </h1>
        <CardDescription>{t.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {props.account ? (
          <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2">
            <p className="flex items-center gap-2 text-sm">
              <ShieldCheck aria-hidden className="text-primary size-4" />
              <span className="text-muted-foreground">{t.connectedAs}</span>
              <strong className="font-medium">{props.account.label}</strong>
            </p>
            <Button variant="ghost" size="sm" onClick={() => void disconnect()}>
              <LogOut aria-hidden className="size-4" />
              {t.disconnect}
            </Button>
          </div>
        ) : loadFailed ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              {t.loadFailed}
              <Button size="sm" variant="outline" onClick={retryLoad}>
                {t.tryAgain}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <Button
            className="self-start"
            size="lg"
            disabled={!ready || busy}
            onClick={() => void connect()}
          >
            {!ready ? (
              <>
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
                {t.loading}
              </>
            ) : busy ? (
              t.connecting
            ) : (
              t.connect
            )}
          </Button>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {error === 'tasksRequired'
                ? t.tasksRequired
                : error === 'googleNetwork'
                  ? t.network
                  : strings.authErrors[error]}
            </AlertDescription>
          </Alert>
        )}
        {props.listsFailed && (
          <Alert variant="destructive">
            <AlertDescription>{listsMessage(props.listsFailed)}</AlertDescription>
          </Alert>
        )}
        <div className="flex justify-between gap-3">
          <Button variant="ghost" onClick={props.onBack}>
            <ArrowLeft aria-hidden className="size-4" />
            {strings.wizard.back}
          </Button>
          {props.account && (
            <Button
              disabled={props.continuing}
              onClick={() => props.account && props.onContinue(props.account)}
            >
              {t.continue}
              <ArrowRight aria-hidden className="size-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

/** Says why the Google lists could not be read, with the one fix that usually helps. */
function listsMessage(error: ItemError): string {
  if (error.kind === 'transient') return t.network
  if (error.kind === 'permanent' && error.status === 403) return t.tasksApiOff
  if (error.status) return t.listsFailedStatus(error.status)
  return t.listsFailed
}
