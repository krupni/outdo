import { useEffect, useRef, useState } from 'react'
import { Discovery } from '@/core/engine'
import type { Account } from '@/core/ports'
import { DEFAULT_DESTINATION, type DestinationId } from '../destinations'
import { type Step, Stepper } from '../layout/Stepper'
import { useServices } from '../services'
import { StartPage } from '../start/StartPage'
import { strings } from '../strings'
import { ChooseLists, type ListSelection } from './steps/ChooseLists'
import { ConnectGoogle } from './steps/ConnectGoogle'
import { useMicrosoftSignIn } from './useMicrosoftSignIn'

/** Steps of the Google path, shown once the user continues to Google Tasks. */
export const GOOGLE_STEPS: readonly Step[] = [
  { id: 'connect-google', label: strings.steps.connectGoogle },
  { id: 'review', label: strings.steps.review },
  { id: 'migrate', label: strings.steps.migrate },
  { id: 'report', label: strings.steps.report },
]

/** Index into GOOGLE_STEPS while on the Google path. */
type GoogleStep = number

const EMPTY_SELECTION: ListSelection = { chosen: new Map(), includeCompleted: true }

/**
 * Start page → lists and destination → (Google steps). The screen follows
 * from whether Microsoft is connected, so a reload while signed in lands on
 * the lists (specs: start-page, destination-choice, migration-run "Guided steps").
 */
export function Wizard() {
  const { microsoft, todoReader, google } = useServices()
  const [account, setAccount] = useState<Account | undefined>(() => microsoft?.currentAccount())
  const [selection, setSelection] = useState<ListSelection>(EMPTY_SELECTION)
  const [destination, setDestination] = useState<DestinationId>(DEFAULT_DESTINATION)
  const [googleStep, setGoogleStep] = useState<GoogleStep>()
  // One discovery per connected Microsoft account; it caches what it read.
  const [discovery, setDiscovery] = useState<Discovery | undefined>(() =>
    account && todoReader ? new Discovery(todoReader) : undefined,
  )
  const heading = useRef<HTMLHeadingElement>(null)
  const googleAvailable = google !== undefined

  const screen = !account || !discovery ? 'start' : googleStep === undefined ? 'choose' : 'google'
  const firstRender = useRef(true)
  // Move focus to the new screen's heading so keyboard and screen-reader
  // users land on it; not on first load, where the browser decides.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the screen changes
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    window.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
  }, [screen])

  const changeAccount = (next: Account | undefined) => {
    setAccount(next)
    setSelection(EMPTY_SELECTION)
    setGoogleStep(undefined)
    setDiscovery(next && todoReader ? new Discovery(todoReader) : undefined)
  }

  const { disconnect } = useMicrosoftSignIn(microsoft, changeAccount)

  const reconnect = async () => {
    if (!microsoft) return
    try {
      await microsoft.signIn()
      await discovery?.restart()
    } catch {
      changeAccount(undefined) // the start page explains sign-in problems
    }
  }

  if (screen === 'start' || !account || !discovery || !todoReader) {
    return (
      <StartPage
        auth={microsoft}
        googleAvailable={googleAvailable}
        onAccountChange={changeAccount}
        headingRef={heading}
      />
    )
  }

  if (screen === 'google' && googleStep !== undefined) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
        <Stepper steps={GOOGLE_STEPS} current={googleStep} />
        <ConnectGoogle headingRef={heading} onBack={() => setGoogleStep(undefined)} />
      </div>
    )
  }

  return (
    <ChooseLists
      discovery={discovery}
      reader={todoReader}
      account={account}
      selection={selection}
      onSelectionChange={setSelection}
      destination={destination}
      onDestinationChange={setDestination}
      googleAvailable={googleAvailable}
      onContinueToGoogle={() => setGoogleStep(0)}
      onDisconnect={() => void disconnect().catch(() => {})}
      onReconnect={() => void reconnect()}
      headingRef={heading}
    />
  )
}
