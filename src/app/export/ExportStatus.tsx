import { CircleCheck, RotateCw } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { strings } from '../strings'
import type { ExportState } from './useExport'

/** Progress text of a running export, shown here and next to the download button. */
export function exportProgressText({ done, total }: { done: number; total: number }) {
  return done < total ? strings.export.reading(done, total) : strings.export.building
}

const t = strings.export

interface ExportStatusProps {
  state: ExportState
  onRetry: () => void
  /** Signs in again when Microsoft's session expired. */
  onReconnect: () => void
}

/** Progress, confirmation and errors of an in-place export (spec: destination-choice). */
export function ExportStatus({ state, onRetry, onReconnect }: ExportStatusProps) {
  if (state.kind === 'idle') return null

  if (state.kind === 'running') {
    const { done, total } = state.progress
    return (
      <div className="flex flex-col gap-2" aria-live="polite">
        <Progress value={(done / Math.max(total, 1)) * 100} />
        <p className="text-muted-foreground text-sm">{exportProgressText(state.progress)}</p>
      </div>
    )
  }

  if (state.kind === 'done') {
    return (
      <Alert role="status" className="border-primary/30 bg-brand-soft">
        <CircleCheck aria-hidden className="text-primary" />
        <AlertTitle>{t.saved(state.name)}</AlertTitle>
        <AlertDescription>{t.savedHint}</AlertDescription>
      </Alert>
    )
  }

  return (
    <Alert variant="destructive">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        {state.signInRequired
          ? strings.authErrors.signInRequired
          : state.list
            ? t.failed(state.list)
            : t.failedUnknown}
        {state.signInRequired ? (
          <Button size="sm" onClick={onReconnect}>
            {strings.chooseLists.reconnect}
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RotateCw aria-hidden className="size-3.5" />
            {t.retry}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )
}
