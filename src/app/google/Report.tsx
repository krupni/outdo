import { ArrowLeft, Download, ExternalLink, RotateCw, Trash2 } from 'lucide-react'
import { type RefObject, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import type { ItemResult, MigrationSession, SessionSnapshot } from '@/core/engine'
import { saveFile } from '../download'
import { strings } from '../strings'

const t = strings.report

interface ReportProps {
  session: MigrationSession
  snapshot: SessionSnapshot
  onDone: () => void
  headingRef?: RefObject<HTMLHeadingElement | null>
  /** Injected in tests. */
  save?: typeof saveFile
  now?: () => Date
}

/** Builds the downloadable report: results only, no account ids or tokens. */
export function reportFile(snapshot: SessionSnapshot, now: Date) {
  const items = snapshot.results.map((r) => ({
    kind: r.kind,
    list: r.listName,
    title: r.title,
    outcome: r.outcome,
    ...(r.reason ? { reason: r.reason } : {}),
    ...(r.recovered ? { recovered: true } : {}),
    ...(r.error ? { error: r.error } : {}),
  }))
  const content = JSON.stringify(
    {
      format: 'relist-migration-report',
      version: 1,
      createdAt: now.toISOString(),
      status: snapshot.status,
      totals: {
        created: snapshot.progress.created,
        skipped: snapshot.progress.skipped,
        failed: snapshot.progress.failed,
      },
      losses: snapshot.plan?.losses ?? [],
      items,
    },
    null,
    2,
  )
  return {
    name: `relist-report-${now.toISOString().slice(0, 10)}.json`,
    mimeType: 'application/json',
    content,
  }
}

/** Final report (spec: migration-run "Final report", "Resume without duplicates"). */
export function Report(props: ReportProps) {
  const { snapshot, session } = props
  const { save = saveFile, now = () => new Date() } = props
  const [forgotten, setForgotten] = useState(false)
  const failed = snapshot.results.filter((r) => r.outcome === 'failed')
  const skipped = snapshot.results.filter((r) => r.outcome === 'skipped')

  const forget = async () => {
    try {
      await session.forgetPreviousMigrations()
      setForgotten(true)
    } catch {
      // Only possible while a run is still finishing; the button can be pressed again.
    }
  }

  return (
    <Card>
      <CardHeader>
        <h1
          ref={props.headingRef}
          tabIndex={-1}
          className="text-xl font-semibold tracking-tight outline-none"
        >
          {snapshot.status === 'cancelled'
            ? t.titleCancelled
            : snapshot.status === 'failed'
              ? t.titleStopped
              : t.titleDone}
        </h1>
        <CardDescription>
          {t.summary(
            snapshot.progress.created,
            snapshot.progress.skipped,
            snapshot.progress.failed,
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {snapshot.status === 'failed' && (
          <Alert variant="destructive">
            <AlertDescription>
              {snapshot.error?.reason === 'journalUnavailable'
                ? t.journalUnavailable
                : t.unexpected}
            </AlertDescription>
          </Alert>
        )}
        {failed.length > 0 && <ResultList title={t.failedTitle} items={failed} />}
        {skipped.length > 0 && <ResultList title={t.skippedTitle} items={skipped} />}

        {forgotten && (
          <Alert role="status">
            <AlertDescription>{t.forgotten}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap gap-2">
          {failed.length > 0 && snapshot.status === 'done' && (
            <Button onClick={() => void session.retryFailed().catch(() => {})}>
              <RotateCw aria-hidden className="size-4" />
              {t.retryFailed}
            </Button>
          )}
          <Button variant="outline" onClick={() => save(reportFile(snapshot, now()))}>
            <Download aria-hidden className="size-4" />
            {t.download}
          </Button>
          <Button variant="outline" asChild>
            <a href="https://tasks.google.com/" target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden className="size-4" />
              {t.openGoogle}
            </a>
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <Button variant="ghost" onClick={props.onDone}>
            <ArrowLeft aria-hidden className="size-4" />
            {t.again}
          </Button>
          <div className="flex flex-col items-end gap-1">
            <Button variant="ghost" size="sm" disabled={forgotten} onClick={() => void forget()}>
              <Trash2 aria-hidden className="size-4" />
              {t.forget}
            </Button>
            <span className="text-muted-foreground max-w-xs text-right text-xs">
              {t.forgetHint}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ResultList({ title, items }: { title: string; items: readonly ItemResult[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border text-sm">
        {items.map((item) => (
          <li key={item.key} className="flex flex-wrap justify-between gap-2 px-3 py-2">
            <span>
              <span className="font-medium">{item.title}</span>
              <span className="text-muted-foreground"> · {item.listName}</span>
            </span>
            <span className="text-muted-foreground text-xs">
              {item.reason
                ? t.reasons[item.reason]
                : item.error
                  ? `${item.error.kind}${item.error.status ? ` (HTTP ${item.error.status})` : ''}`
                  : ''}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
