import { type RefObject, useEffect, useRef, useState } from 'react'
import { isProviderError, type ListMapping, mapLists, type SourceList } from '@/core/domain'
import { type ItemError, MigrationSession, toItemError } from '@/core/engine'
import type { Account } from '@/core/ports'
import { type Step, Stepper } from '../layout/Stepper'
import { useServices } from '../services'
import { strings } from '../strings'
import { WaitBanner } from '../WaitBanner'
import { useStore } from '../wizard/useStore'
import { ConnectGoogle } from './ConnectGoogle'
import { Migrate } from './Migrate'
import { Report } from './Report'
import { Review, type ReviewOptions } from './Review'

/** Steps of the Google path (spec: migration-run "Guided steps"). */
export const GOOGLE_STEPS: readonly Step[] = [
  { id: 'connect-google', label: strings.steps.connectGoogle },
  { id: 'review', label: strings.steps.review },
  { id: 'migrate', label: strings.steps.migrate },
  { id: 'report', label: strings.steps.report },
]

interface GoogleFlowProps {
  microsoftAccount: Account
  lists: readonly SourceList[]
  includeCompleted: boolean
  onBack: () => void
  headingRef?: RefObject<HTMLHeadingElement | null>
  /** Injected in tests. */
  timeZone?: string
}

/** Connect Google → review → migrate → report, driven by one MigrationSession. */
export function GoogleFlow(props: GoogleFlowProps) {
  const { google, tasksWriter, todoReader, journal, clock } = useServices()
  const [account, setAccount] = useState<Account | undefined>(() => google?.currentAccount())
  const [session, setSession] = useState<MigrationSession>()
  const [mappings, setMappings] = useState<ListMapping[]>([])
  const [options, setOptions] = useState<ReviewOptions>({ subtasks: true, keepDetails: true })
  /** Why reading the existing Google lists failed, if it did. */
  const [prepareError, setPrepareError] = useState<ItemError>()
  const [preparing, setPreparing] = useState(false)
  /** Id of the account a review is being prepared for; stale results are dropped. */
  const accountRef = useRef(account?.id)
  const timeZone = props.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  const load = (s: MigrationSession, maps: ListMapping[], opts: ReviewOptions) =>
    s.load(maps, { ...opts, includeCompleted: props.includeCompleted, timeZone })

  const review = async (googleAccount: Account) => {
    if (!tasksWriter || !todoReader || !journal || !clock || preparing) return
    setPrepareError(undefined)
    setPreparing(true)
    try {
      const existing = await tasksWriter.listTaskLists()
      // Disconnected or switched account meanwhile: this result is stale.
      if (accountRef.current !== googleAccount.id) return
      const maps = mapLists([...props.lists], existing)
      const s = new MigrationSession({
        reader: todoReader,
        writer: tasksWriter,
        journal,
        clock,
        accounts: { source: props.microsoftAccount.id, target: googleAccount.id },
      })
      setMappings(maps)
      setSession(s)
      void load(s, maps, options)
    } catch (error) {
      if (accountRef.current !== googleAccount.id) return
      setPrepareError(toItemError(error))
      // Expired or revoked Google access: show the connect button again.
      if (isProviderError(error) && error.kind === 'auth') changeAccount(undefined)
    } finally {
      setPreparing(false)
    }
  }

  const changeAccount = (next: Account | undefined) => {
    accountRef.current = next?.id
    setAccount(next)
    setSession(undefined)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <Body
        {...props}
        account={account}
        session={session}
        mappings={mappings}
        options={options}
        prepareError={prepareError}
        preparing={preparing}
        onAccountChange={changeAccount}
        onReview={(a) => void review(a)}
        onMappingsChange={(maps) => {
          setMappings(maps)
          if (session) void load(session, maps, options)
        }}
        onOptionsChange={(opts) => {
          setOptions(opts)
          if (session) void load(session, mappings, opts)
        }}
        onRestart={() => setSession(undefined)}
      />
    </div>
  )
}

interface BodyProps extends GoogleFlowProps {
  account: Account | undefined
  session: MigrationSession | undefined
  mappings: ListMapping[]
  options: ReviewOptions
  prepareError: ItemError | undefined
  preparing: boolean
  onAccountChange: (account: Account | undefined) => void
  onReview: (account: Account) => void
  onMappingsChange: (mappings: ListMapping[]) => void
  onOptionsChange: (options: ReviewOptions) => void
  onRestart: () => void
}

function Body(props: BodyProps) {
  if (!props.account || !props.session) {
    return (
      <>
        <Stepper steps={GOOGLE_STEPS} current={0} />
        <WaitBanner />
        <ConnectGoogle
          account={props.account}
          onAccountChange={props.onAccountChange}
          onContinue={props.onReview}
          onBack={props.onBack}
          listsFailed={props.prepareError}
          continuing={props.preparing}
          {...(props.headingRef ? { headingRef: props.headingRef } : {})}
        />
      </>
    )
  }
  return <SessionSteps {...props} session={props.session} />
}

function SessionSteps(props: BodyProps & { session: MigrationSession }) {
  const snapshot = useStore(props.session)
  const { status, error } = snapshot
  const loadProblem = error?.reason === 'readFailed' || error?.reason === 'invalidOptions'
  const step =
    status === 'running' || status === 'paused' || status === 'needsReauth'
      ? 2
      : status === 'done' || status === 'cancelled' || (status === 'failed' && !loadProblem)
        ? 3
        : 1
  // The browser asks before the tab is closed while writing (spec: closing the tab).
  useLeaveWarning(step === 2 || (step === 3 && snapshot.busy))
  return (
    <>
      <Stepper steps={GOOGLE_STEPS} current={step} />
      <WaitBanner />
      {step === 1 && (
        <Review
          session={props.session}
          snapshot={snapshot}
          mappings={props.mappings}
          options={props.options}
          onMappingsChange={props.onMappingsChange}
          onOptionsChange={props.onOptionsChange}
          onBack={props.onRestart}
          microsoftAccountId={props.microsoftAccount.id}
          googleAccountId={
            props.session.getSnapshot().plan?.accounts.target ?? props.account?.id ?? ''
          }
          {...(props.headingRef ? { headingRef: props.headingRef } : {})}
        />
      )}
      {step === 2 && (
        <Migrate
          session={props.session}
          snapshot={snapshot}
          {...(props.headingRef ? { headingRef: props.headingRef } : {})}
        />
      )}
      {step === 3 && (
        <Report
          session={props.session}
          snapshot={snapshot}
          onDone={props.onBack}
          {...(props.headingRef ? { headingRef: props.headingRef } : {})}
        />
      )}
    </>
  )
}

function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = strings.migrate.leaveWarning
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [active])
}
