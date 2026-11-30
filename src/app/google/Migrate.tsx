import { Pause, Play, RefreshCw, X } from 'lucide-react'
import { type RefObject, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { MigrationSession, SessionSnapshot } from '@/core/engine'
import { useServices } from '../services'
import { strings } from '../strings'

const t = strings.migrate

interface MigrateProps {
  session: MigrationSession
  snapshot: SessionSnapshot
  headingRef?: RefObject<HTMLHeadingElement | null>
}

/** Live progress (spec: migration-run "Live progress", "Pause and cancel"). */
export function Migrate({ session, snapshot, headingRef }: MigrateProps) {
  const services = useServices()
  const [reconnecting, setReconnecting] = useState(false)
  const [otherAccount, setOtherAccount] = useState(false)
  const { progress, status } = snapshot
  const done = progress.created + progress.skipped + progress.failed
  const percent = (done / Math.max(progress.total, 1)) * 100

  const reconnect = async () => {
    const auth = snapshot.reauth === 'google' ? services.google : services.microsoft
    if (!auth) return
    setReconnecting(true)
    setOtherAccount(false)
    try {
      const account = await auth.signIn()
      // The plan, the review and the journal belong to the accounts the run started with.
      const expected =
        snapshot.reauth === 'google'
          ? snapshot.plan?.accounts.target
          : snapshot.plan?.accounts.source
      if (account.id !== expected) {
        await auth.signOut()
        setOtherAccount(true)
        return
      }
      await session.resume()
    } catch {
      // Still needs a reconnect; the prompt stays.
    } finally {
      setReconnecting(false)
    }
  }

  const provider = snapshot.reauth ? strings.waits.providers[snapshot.reauth] : ''

  return (
    <Card>
      <CardHeader>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-semibold tracking-tight outline-none"
        >
          {t.title}
        </h1>
        <CardDescription>{t.keepOpen}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2" aria-live="polite">
          <Progress value={percent} aria-label={t.title} />
          <p className="text-sm">
            {t.counts(progress.created, progress.skipped, progress.failed, progress.total)}
          </p>
          {progress.currentList && status === 'running' && (
            <p className="text-muted-foreground text-sm">{t.current(progress.currentList)}</p>
          )}
        </div>

        {status === 'paused' && (
          <Alert>
            <AlertDescription>
              {snapshot.stopReason === 'rateLimited'
                ? t.rateLimited
                : snapshot.stopReason === 'offline'
                  ? t.offline
                  : t.paused}
            </AlertDescription>
          </Alert>
        )}
        {otherAccount && status === 'needsReauth' && (
          <Alert variant="destructive">
            <AlertDescription>{t.otherAccount(provider)}</AlertDescription>
          </Alert>
        )}
        {status === 'needsReauth' && (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              {t.reauth(provider)}
              <Button size="sm" disabled={reconnecting} onClick={() => void reconnect()}>
                <RefreshCw aria-hidden className="size-3.5" />
                {t.reconnect(provider)}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {status === 'running' && (
            <Button variant="outline" onClick={() => void session.pause().catch(() => {})}>
              <Pause aria-hidden className="size-4" />
              {t.pause}
            </Button>
          )}
          {status === 'paused' && (
            // `busy`: the loop is still finishing the item that was in flight when pausing.
            <Button disabled={snapshot.busy} onClick={() => void session.resume().catch(() => {})}>
              <Play aria-hidden className="size-4" />
              {t.resume}
            </Button>
          )}
          <Button variant="ghost" onClick={() => void session.cancel().catch(() => {})}>
            <X aria-hidden className="size-4" />
            {t.cancel}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
