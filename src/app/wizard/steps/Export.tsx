import { Download } from 'lucide-react'
import { useId, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { ExportFormat, SourceList } from '@/core/domain'
import { type ExportProgress, ExportReadError, runExport } from '@/core/engine'
import type { SourceReader } from '@/core/ports'
import { saveFile } from '../../download'
import { strings } from '../../strings'

const t = strings.export
const FORMATS: readonly ExportFormat[] = ['json', 'csv', 'markdown', 'ical', 'todoist']

type State =
  | { kind: 'idle' }
  | { kind: 'running'; progress: ExportProgress }
  | { kind: 'done'; name: string }
  | { kind: 'failed'; list: string; signInRequired: boolean }

interface ExportProps {
  reader: SourceReader
  lists: readonly SourceList[]
  includeCompleted: boolean
  onBack: () => void
  /** Signs in again when Microsoft's session expired. */
  onReconnect: () => void
  /** Injected in tests. */
  save?: typeof saveFile
  timeZone?: string
}

/** Download the selected lists as a file (spec: todo-export). */
export function Export(props: ExportProps) {
  const { save = saveFile } = props
  const [format, setFormat] = useState<ExportFormat>('json')
  const [state, setState] = useState<State>({ kind: 'idle' })
  const id = useId()
  const running = state.kind === 'running'

  const download = async () => {
    setState({ kind: 'running', progress: { done: 0, total: props.lists.length } })
    try {
      const file = await runExport(
        props.reader,
        {
          format,
          lists: props.lists,
          includeCompleted: props.includeCompleted,
          options: {
            timeZone: props.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
            exportedAt: new Date().toISOString(),
          },
        },
        (progress) => setState({ kind: 'running', progress }),
      )
      save(file)
      setState({ kind: 'done', name: file.name })
    } catch (error) {
      const read = error instanceof ExportReadError ? error : undefined
      setState({
        kind: 'failed',
        list: read?.list.name ?? '',
        signInRequired: read?.error.kind === 'auth',
      })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <CardDescription>{t.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2" disabled={running}>
          <legend className="mb-2 text-sm font-medium">{t.formatLegend}</legend>
          {FORMATS.map((value) => (
            <label
              key={value}
              className="has-checked:border-primary has-checked:bg-muted/50 flex cursor-pointer items-start gap-3 rounded-md border p-3"
            >
              <input
                type="radio"
                name="export-format"
                value={value}
                checked={format === value}
                onChange={() => setFormat(value)}
                aria-labelledby={`${id}-${value}`}
                aria-describedby={`${id}-${value}-hint`}
                className="accent-primary mt-1"
              />
              <span className="flex flex-col gap-0.5">
                <span id={`${id}-${value}`} className="text-sm font-medium">
                  {t.formats[value].label}
                </span>
                <span id={`${id}-${value}-hint`} className="text-muted-foreground text-xs">
                  {t.formats[value].hint}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        {state.kind === 'running' && (
          <div className="flex flex-col gap-2" aria-live="polite">
            <Progress value={(state.progress.done / Math.max(state.progress.total, 1)) * 100} />
            <p className="text-muted-foreground text-sm">
              {state.progress.currentList
                ? t.reading(state.progress.currentList, state.progress.done, state.progress.total)
                : t.building}
            </p>
          </div>
        )}
        {state.kind === 'done' && (
          <Alert>
            <AlertDescription>{t.saved(state.name)}</AlertDescription>
          </Alert>
        )}
        {state.kind === 'failed' && state.signInRequired && (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-4">
              {strings.authErrors.signInRequired}
              <Button size="sm" onClick={props.onReconnect}>
                {strings.chooseLists.reconnect}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {state.kind === 'failed' && !state.signInRequired && (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-4">
              {state.list ? t.failed(state.list) : t.failedUnknown}
              <Button size="sm" variant="outline" onClick={() => void download()}>
                {t.retry}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <div className="flex justify-between">
          <Button variant="ghost" onClick={props.onBack} disabled={running}>
            {strings.wizard.back}
          </Button>
          <Button onClick={() => void download()} disabled={running}>
            <Download aria-hidden className="size-4" />
            {t.download}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
