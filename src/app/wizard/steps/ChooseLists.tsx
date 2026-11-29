import { Download, LoaderCircle, RotateCw } from 'lucide-react'
import { useEffect, useId } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import type { SourceList } from '@/core/domain'
import type { DiscoveredList, Discovery } from '@/core/engine'
import { strings } from '../../strings'
import { useStore } from '../useStore'

const t = strings.chooseLists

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
  selection: ListSelection
  onSelectionChange: (selection: ListSelection) => void
  onReconnect: () => void
  onBack: () => void
  onContinue: () => void
  /** Opens the export (spec: todo-export "Export without Google"). */
  onDownload?: (lists: SourceList[]) => void
}

/** Step 2: choose lists (spec: migration-run "List selection"). */
export function ChooseLists(props: ChooseListsProps) {
  const { discovery, selection, onSelectionChange } = props
  const snapshot = useStore(discovery)
  const completedId = useId()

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

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <CardDescription>{t.description}</CardDescription>
      </CardHeader>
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
          <p className="text-muted-foreground text-sm">{t.loadingLists}</p>
        )}

        {snapshot.lists.length > 0 && (
          <>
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
            <ul className="flex flex-col gap-1">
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
            <Separator />
            <p className="text-muted-foreground text-sm" aria-live="polite">
              {selected.length === 0
                ? t.noneSelected
                : stillCounting
                  ? t.waitingForCounts
                  : t.summary(selected.length, taskCount)}
            </p>
          </>
        )}

        <div className="flex justify-between">
          <Button variant="ghost" onClick={props.onBack}>
            {strings.wizard.back}
          </Button>
          <div className="flex gap-2">
            {props.onDownload && (
              <Button
                variant="outline"
                disabled={selected.length === 0}
                onClick={() => props.onDownload?.(selected.map((entry) => entry.list))}
              >
                <Download aria-hidden className="size-4" />
                {strings.export.download}
              </Button>
            )}
            <Button disabled={selected.length === 0 || stillCounting} onClick={props.onContinue}>
              {strings.wizard.continue}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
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
          {list.kind === 'flaggedEmails' && (
            <Badge variant="outline">{t.badges.flaggedEmails}</Badge>
          )}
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
