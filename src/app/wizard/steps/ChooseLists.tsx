import { ArrowRight, Download, LoaderCircle, LogOut, RotateCw, ShieldCheck } from 'lucide-react'
import { type RefObject, useEffect, useId } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import type { SourceList } from '@/core/domain'
import type { DiscoveredList, Discovery } from '@/core/engine'
import type { Account, SourceReader } from '@/core/ports'
import { cn } from '@/lib/utils'
import { DESTINATIONS, type DestinationId, isFileFormat } from '../../destinations'
import { ExportStatus, exportProgressText } from '../../export/ExportStatus'
import { useExport } from '../../export/useExport'
import { strings } from '../../strings'
import { WaitBanner } from '../../WaitBanner'
import { useStore } from '../useStore'

const t = strings.chooseLists
const c = strings.choose

export interface ListSelection {
  /** Explicit choices; lists not in the map use their default (flagged email: off). */
  chosen: ReadonlyMap<string, boolean>
  includeCompleted: boolean
}

/** Lists can be chosen while their tasks are still being counted; failed ones cannot. */
export function isSelected(entry: DiscoveredList, selection: ListSelection): boolean {
  if (entry.state === 'failed') return false
  return selection.chosen.get(entry.list.id) ?? entry.list.kind !== 'flaggedEmails'
}

export function selectedTaskCount(entry: DiscoveredList, includeCompleted: boolean): number {
  const total = entry.total ?? 0
  return includeCompleted ? total : total - (entry.completed ?? 0)
}

interface ChooseListsProps {
  discovery: Discovery
  reader: SourceReader
  account: Account
  selection: ListSelection
  onSelectionChange: (selection: ListSelection) => void
  destination: DestinationId
  onDestinationChange: (destination: DestinationId) => void
  /** Whether Google Tasks can be chosen in this build. */
  googleAvailable: boolean
  /** Opens the Google steps with the selected lists. */
  onContinueToGoogle: (lists: SourceList[]) => void
  onDisconnect: () => void
  onReconnect: () => void
  headingRef?: RefObject<HTMLHeadingElement | null>
  /** Injected in tests. */
  exportOptions?: Parameters<typeof useExport>[1]
}

/**
 * Lists and destination on one screen, with the export in place
 * (specs: destination-choice; migration-run "List selection").
 */
export function ChooseLists(props: ChooseListsProps) {
  const { discovery, selection, onSelectionChange, destination } = props
  const snapshot = useStore(discovery)
  const completedId = useId()
  const exporter = useExport(props.reader, props.exportOptions)
  const running = exporter.state.kind === 'running'

  useEffect(() => {
    void discovery.start()
  }, [discovery])

  const selectable = snapshot.lists.filter((l) => l.state !== 'failed')
  const selected = selectable.filter((l) => isSelected(l, selection))
  const stillCounting = selected.some((l) => l.state === 'loading')
  const taskCount = selected.reduce(
    (sum, l) => sum + selectedTaskCount(l, selection.includeCompleted),
    0,
  )
  const counted = snapshot.lists.filter((l) => l.state !== 'loading').length
  const allSelected = selectable.length > 0 && selected.length === selectable.length

  const choose = (listId: string, value: boolean) =>
    onSelectionChange({ ...selection, chosen: new Map(selection.chosen).set(listId, value) })
  const chooseAll = (value: boolean) =>
    onSelectionChange({
      ...selection,
      chosen: new Map(selectable.map((l) => [l.list.id, value])),
    })

  const toGoogle = destination === 'google'
  const info = DESTINATIONS.find((d) => d.id === destination)
  const actionLabel = toGoogle ? c.continueToGoogle : c.download(info?.short ?? '')
  const actionDisabled = selected.length === 0 || running || (toGoogle && stillCounting)

  const act = () => {
    if (isFileFormat(destination)) {
      void exporter.download({
        format: destination,
        lists: selected.map((entry) => entry.list),
        includeCompleted: selection.includeCompleted,
      })
    } else {
      props.onContinueToGoogle(selected.map((entry) => entry.list))
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 pt-8 pb-0 sm:pb-8">
      <div className="flex flex-col gap-4">
        <div className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5">
          <p className="flex min-w-0 items-center gap-2 text-sm">
            <ShieldCheck aria-hidden className="text-primary size-4 shrink-0" />
            <span className="text-muted-foreground">{strings.microsoft.connectedAs}</span>
            <strong className="truncate font-medium">{props.account.label}</strong>
          </p>
          <Button variant="ghost" size="sm" disabled={running} onClick={props.onDisconnect}>
            <LogOut aria-hidden className="size-4" />
            {strings.microsoft.disconnect}
          </Button>
        </div>
        <h1
          ref={props.headingRef}
          tabIndex={-1}
          className="text-3xl font-semibold tracking-tight outline-none"
        >
          {c.title}
        </h1>
        <WaitBanner />
      </div>

      <section aria-labelledby="lists-title" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="lists-title" className="text-lg font-semibold">
            <span className="text-primary mr-2">1</span>
            {t.title}
          </h2>
          <p className="text-muted-foreground text-sm">{t.description}</p>
        </div>

        <Card className="py-4">
          <CardContent className="flex flex-col gap-4">
            {snapshot.reauth && (
              <Alert variant="destructive">
                <AlertDescription className="flex items-center justify-between gap-4">
                  {strings.authErrors.signInRequired}
                  <Button size="sm" onClick={props.onReconnect}>
                    {t.reconnect}
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            {snapshot.status === 'failed' && !snapshot.reauth && snapshot.lists.length === 0 && (
              <Alert variant="destructive">
                <AlertDescription className="flex items-center justify-between gap-4">
                  {t.readFailed}
                  <Button size="sm" variant="outline" onClick={() => void discovery.restart()}>
                    {t.tryAgain}
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            {snapshot.lists.length === 0 && snapshot.status === 'loading' && (
              <p className="text-muted-foreground flex items-center gap-2 text-sm">
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
                {t.loadingLists}
              </p>
            )}

            {snapshot.lists.length > 0 && (
              <fieldset disabled={running} className="flex min-w-0 flex-col gap-3">
                <legend className="sr-only">{t.title}</legend>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={selectable.length === 0}
                    onClick={() => chooseAll(!allSelected)}
                  >
                    {allSelected ? t.selectNone : t.selectAll}
                  </Button>
                  <div className="flex items-center gap-2 text-sm">
                    <Checkbox
                      id={completedId}
                      checked={selection.includeCompleted}
                      onCheckedChange={(value) =>
                        onSelectionChange({ ...selection, includeCompleted: value === true })
                      }
                    />
                    <label htmlFor={completedId}>{t.includeCompleted}</label>
                  </div>
                </div>
                <Separator />
                {snapshot.status === 'loading' && (
                  <p
                    className="text-muted-foreground flex items-center gap-2 text-xs"
                    aria-live="polite"
                  >
                    <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
                    {t.progress(counted, snapshot.lists.length)}
                  </p>
                )}
                <ul className="-mx-2 flex flex-col gap-1 px-2 sm:max-h-[26rem] sm:overflow-y-auto">
                  {snapshot.lists.map((entry) => (
                    <ListRow
                      key={entry.list.id}
                      entry={entry}
                      selected={isSelected(entry, selection)}
                      includeCompleted={selection.includeCompleted}
                      onToggle={(value) => choose(entry.list.id, value)}
                      onRetry={() => void discovery.retry(entry.list.id)}
                    />
                  ))}
                </ul>
              </fieldset>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="destination-title" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="destination-title" className="text-lg font-semibold">
            <span className="text-primary mr-2">2</span>
            {c.destinationTitle}
          </h2>
          <p className="text-muted-foreground text-sm">
            {props.googleAvailable ? c.destinationLead : c.destinationLeadFilesOnly}
          </p>
        </div>
        <DestinationPicker
          value={destination}
          onChange={props.onDestinationChange}
          googleAvailable={props.googleAvailable}
          disabled={running}
        />
        <ExportStatus
          state={exporter.state}
          onRetry={() => void exporter.retry()}
          onReconnect={props.onReconnect}
        />
      </section>

      <div className="bg-background/95 supports-backdrop-filter:bg-background/80 sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 backdrop-blur sm:bottom-4 sm:mx-0 sm:rounded-xl sm:border sm:shadow-lg">
        {/* ExportStatus announces export progress; this line only shows it. */}
        <p className="text-muted-foreground text-sm" aria-live={running ? 'off' : 'polite'}>
          {exporter.state.kind === 'running'
            ? exportProgressText(exporter.state.progress)
            : selected.length === 0
              ? t.noneSelected
              : stillCounting
                ? t.waitingForCounts
                : t.summary(selected.length, taskCount)}
        </p>
        <Button
          size="lg"
          disabled={actionDisabled}
          aria-busy={running}
          onClick={act}
          className="max-sm:flex-1"
        >
          {running ? (
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
          ) : toGoogle ? (
            <ArrowRight aria-hidden className="size-4" />
          ) : (
            <Download aria-hidden className="size-4" />
          )}
          {running ? c.preparing : actionLabel}
        </Button>
      </div>
    </div>
  )
}

function DestinationPicker(props: {
  value: DestinationId
  onChange: (value: DestinationId) => void
  googleAvailable: boolean
  disabled: boolean
}) {
  const name = useId()
  return (
    <fieldset disabled={props.disabled} className="min-w-0">
      <legend className="sr-only">{c.destinationTitle}</legend>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DESTINATIONS.map(({ id, icon: Icon, name: label, hint }) => {
          const unavailable = id === 'google' && !props.googleAvailable
          return (
            <label
              key={id}
              className={cn(
                'bg-card relative flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors',
                'hover:border-primary/50 has-checked:border-primary has-checked:bg-brand-soft has-checked:ring-primary has-checked:ring-1',
                'has-focus-visible:ring-ring/50 has-focus-visible:ring-3',
                'has-disabled:hover:border-border has-disabled:cursor-not-allowed has-disabled:opacity-60',
              )}
            >
              <input
                type="radio"
                name={name}
                value={id}
                className="sr-only"
                checked={props.value === id}
                disabled={unavailable}
                onChange={() => props.onChange(id)}
                aria-describedby={`${name}-${id}-hint`}
              />
              <span className="bg-background text-primary flex size-9 shrink-0 items-center justify-center rounded-lg border">
                <Icon aria-hidden className="size-4.5" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium">{label}</span>
                <span id={`${name}-${id}-hint`} className="text-muted-foreground text-xs">
                  {unavailable ? strings.destinations.google.unavailable : hint}
                </span>
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function ListRow(props: {
  entry: DiscoveredList
  selected: boolean
  includeCompleted: boolean
  onToggle: (value: boolean) => void
  onRetry: () => void
}) {
  const { entry } = props
  const id = useId()
  const { list } = entry

  let detail: string
  if (entry.state === 'loading') detail = t.counting
  else if (entry.state === 'failed') detail = t.listFailed
  else {
    const completed = entry.completed ?? 0
    detail = t.tasks(entry.total ?? 0) + (completed > 0 ? ` · ${t.completedPart(completed)}` : '')
  }

  return (
    <li className="hover:bg-muted/50 flex items-start gap-3 rounded-md px-2 py-2">
      <Checkbox
        id={id}
        className="mt-0.5"
        checked={props.selected}
        disabled={entry.state === 'failed'}
        onCheckedChange={(value) => props.onToggle(value === true)}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label htmlFor={id} className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="truncate">{list.name}</span>
          {list.kind === 'default' && <Badge variant="secondary">{t.badges.default}</Badge>}
          {list.shared && <Badge variant="outline">{t.badges.shared}</Badge>}
        </label>
        <span
          className={
            entry.state === 'failed'
              ? 'text-destructive text-xs'
              : 'text-muted-foreground flex items-center gap-1.5 text-xs'
          }
        >
          {entry.state === 'loading' && (
            <LoaderCircle aria-hidden className="size-3 animate-spin" />
          )}
          {detail}
        </span>
        {list.kind === 'flaggedEmails' && (
          <span className="text-muted-foreground text-xs">{t.flaggedHint}</span>
        )}
      </div>
      {entry.state === 'failed' && (
        <Button variant="outline" size="sm" onClick={props.onRetry}>
          <RotateCw aria-hidden className="size-3.5" />
          {t.retry}
        </Button>
      )}
    </li>
  )
}
