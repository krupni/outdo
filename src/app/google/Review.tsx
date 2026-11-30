import { ArrowLeft, LoaderCircle, Play } from 'lucide-react'
import { type RefObject, useId, useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { type ListMapping, resolveConflict } from '@/core/domain'
import type { MigrationSession, PlannedList, SessionSnapshot } from '@/core/engine'
import { useServices } from '../services'
import { strings } from '../strings'

const t = strings.review

export interface ReviewOptions {
  subtasks: boolean
  keepDetails: boolean
}

interface ReviewProps {
  session: MigrationSession
  snapshot: SessionSnapshot
  mappings: ListMapping[]
  options: ReviewOptions
  onMappingsChange: (mappings: ListMapping[]) => void
  onOptionsChange: (options: ReviewOptions) => void
  onBack: () => void
  /** Accounts the run is for: a reconnect must not switch to another one. */
  microsoftAccountId: string
  googleAccountId: string
  headingRef?: RefObject<HTMLHeadingElement | null>
}

/**
 * Review before writing (spec: migration-run "Review before writing"): where
 * each list goes, name conflicts, what changes, and an estimate. "Start
 * migration" is the only path to the first write.
 */
export function Review(props: ReviewProps) {
  const { snapshot, mappings } = props
  const plan = snapshot.status === 'ready' ? snapshot.plan : undefined
  const reading = snapshot.status === 'reading'
  const failedList =
    snapshot.status === 'failed' && snapshot.error?.reason === 'readFailed'
      ? mappings.find((m) => m.source.id === (snapshot.error as { listId: string }).listId)
      : undefined

  const choose = (sourceId: string, merge: boolean) =>
    props.onMappingsChange(
      mappings.map((m) =>
        m.source.id === sourceId
          ? resolveConflict(m, merge ? 'mergeIntoExisting' : 'createNew')
          : m,
      ),
    )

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
      <CardContent className="flex flex-col gap-6">
        {reading && (
          <p className="text-muted-foreground flex items-center gap-2 text-sm" aria-live="polite">
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
            {t.reading}
          </p>
        )}
        {snapshot.status === 'failed' && snapshot.reauth && (
          <Reconnect
            provider={snapshot.reauth}
            expectedId={
              snapshot.reauth === 'google' ? props.googleAccountId : props.microsoftAccountId
            }
            onReconnected={() => props.onMappingsChange(mappings)}
          />
        )}
        {snapshot.status === 'failed' && !snapshot.reauth && (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              {failedList ? t.readFailed(failedList.source.name) : strings.export.failedUnknown}
              <Button size="sm" variant="outline" onClick={() => props.onMappingsChange(mappings)}>
                {t.tryAgain}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <ul className="flex flex-col divide-y rounded-lg border">
          {mappings.map((mapping) => (
            <ListRow
              key={mapping.source.id}
              mapping={mapping}
              planned={plan?.lists.find((l) => l.sourceId === mapping.source.id)}
              disabled={reading}
              onChoose={(merge) => choose(mapping.source.id, merge)}
            />
          ))}
        </ul>

        <fieldset className="flex flex-col gap-3" disabled={reading}>
          <legend className="mb-1 text-sm font-semibold">{t.options}</legend>
          <Option
            label={t.subtasks}
            hint={t.subtasksHint}
            checked={props.options.subtasks}
            onChange={(subtasks) => props.onOptionsChange({ ...props.options, subtasks })}
          />
          <Option
            label={t.keepDetails}
            hint={t.keepDetailsHint}
            checked={props.options.keepDetails}
            onChange={(keepDetails) => props.onOptionsChange({ ...props.options, keepDetails })}
          />
        </fieldset>

        {plan && (
          <section aria-labelledby="losses-title" className="flex flex-col gap-2">
            <h2 id="losses-title" className="text-sm font-semibold">
              {t.lossesTitle}
            </h2>
            {plan.losses.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t.noLosses}</p>
            ) : (
              <ul className="text-muted-foreground list-disc pl-5 text-sm">
                {plan.losses.map((loss) => (
                  <li key={`${loss.field}-${loss.handling}`}>
                    {t.loss(t.fields[loss.field], t.handling[loss.handling], loss.tasks)}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-muted-foreground text-xs">{t.order}</p>
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <Button variant="ghost" onClick={props.onBack} disabled={reading}>
            <ArrowLeft aria-hidden className="size-4" />
            {t.back}
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            {plan && (
              <p className="text-muted-foreground text-sm" aria-live="polite">
                {t.totals(
                  plan.totals.lists,
                  plan.totals.tasks,
                  plan.totals.subtasks,
                  plan.totals.writeRequests,
                )}
              </p>
            )}
            <Button
              size="lg"
              disabled={!plan || plan.totals.lists === 0}
              onClick={() => void props.session.start().catch(() => {})}
            >
              <Play aria-hidden className="size-4" />
              {t.start}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ListRow(props: {
  mapping: ListMapping
  planned: PlannedList | undefined
  disabled: boolean
  onChoose: (merge: boolean) => void
}) {
  const { mapping, planned } = props
  const name = useId()
  const target = mapping.target
  const subtasks = planned?.tasks.reduce((sum, task) => sum + task.subtasks.length, 0) ?? 0
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{mapping.source.name}</span>
        {planned && (
          <span className="text-muted-foreground text-xs">
            {t.counts(planned.tasks.length, subtasks)}
          </span>
        )}
      </div>
      <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
        →
        <Badge variant="secondary">
          {target.kind === 'googleDefault'
            ? t.target.googleDefault
            : target.kind === 'existing'
              ? `${t.target.existing}: ${target.title}`
              : `${t.target.new}: ${target.title}`}
        </Badge>
      </p>
      {mapping.conflict && (
        <fieldset disabled={props.disabled} className="flex flex-col gap-1.5">
          <legend className="text-sm text-amber-700 dark:text-amber-400">
            {t.conflict(mapping.conflict.title)}
          </legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={name}
              className="accent-primary"
              checked={target.kind !== 'existing'}
              onChange={() => props.onChoose(false)}
            />
            {t.createNew}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={name}
              className="accent-primary"
              checked={target.kind === 'existing'}
              onChange={() => props.onChoose(true)}
            />
            {t.merge}
          </label>
        </fieldset>
      )}
    </li>
  )
}

function Option(props: {
  label: string
  hint: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        className="mt-0.5"
        checked={props.checked}
        onCheckedChange={(value) => props.onChange(value === true)}
        aria-describedby={`${id}-hint`}
      />
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="text-sm font-medium">
          {props.label}
        </label>
        <span id={`${id}-hint`} className="text-muted-foreground text-xs">
          {props.hint}
        </span>
      </div>
    </div>
  )
}

function Reconnect(props: {
  provider: 'microsoft' | 'google'
  expectedId: string
  onReconnected: () => void
}) {
  const services = useServices()
  const [busy, setBusy] = useState(false)
  const [otherAccount, setOtherAccount] = useState(false)
  const name = strings.waits.providers[props.provider]
  const reconnect = async () => {
    const auth = props.provider === 'google' ? services.google : services.microsoft
    if (!auth) return
    setBusy(true)
    setOtherAccount(false)
    try {
      const account = await auth.signIn()
      if (account.id !== props.expectedId) {
        await auth.signOut()
        setOtherAccount(true)
        return
      }
      props.onReconnected()
    } catch {
      // Still signed out; the button stays.
    } finally {
      setBusy(false)
    }
  }
  return (
    <Alert variant="destructive">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        {otherAccount ? strings.migrate.otherAccount(name) : t.reauth(name)}
        <Button size="sm" disabled={busy} onClick={() => void reconnect()}>
          {t.reconnect(name)}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
