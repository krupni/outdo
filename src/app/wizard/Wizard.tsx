import { useEffect, useRef, useState } from 'react'
import type { SourceList } from '@/core/domain'
import { Discovery } from '@/core/engine'
import type { Account } from '@/core/ports'
import { DEFAULT_DESTINATION, type DestinationId } from '../destinations'
import { GoogleFlow } from '../google/GoogleFlow'
import { useServices } from '../services'
import { StartPage } from '../start/StartPage'
import { ChooseLists, type ListSelection } from './steps/ChooseLists'
import { useMicrosoftSignIn } from './useMicrosoftSignIn'

const EMPTY_SELECTION: ListSelection = { chosen: new Map(), includeCompleted: true }

/**
 * Start page → lists and destination → (Google steps). The screen follows
 * from whether Microsoft is connected, so a reload while signed in lands on
 * the lists (specs: start-page, destination-choice, migration-run "Guided steps").
 */
export function Wizard() {
  const { microsoft, todoReader, google, tasksWriter, journal, clock } = useServices()
  const [account, setAccount] = useState<Account | undefined>(() => microsoft?.currentAccount())
  const [selection, setSelection] = useState<ListSelection>(EMPTY_SELECTION)
  const [destination, setDestination] = useState<DestinationId>(DEFAULT_DESTINATION)
  /** The lists sent to Google; set while on the Google path. */
  const [googleLists, setGoogleLists] = useState<SourceList[]>()
  // One discovery per connected Microsoft account; it caches what it read.
  const [discovery, setDiscovery] = useState<Discovery | undefined>(() =>
    account && todoReader ? new Discovery(todoReader) : undefined,
  )
  const heading = useRef<HTMLHeadingElement>(null)
  const googleAvailable = Boolean(google && tasksWriter && journal && clock)

  const screen = !account || !discovery ? 'start' : googleLists === undefined ? 'choose' : 'google'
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
    setGoogleLists(undefined)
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

  if (screen === 'google' && googleLists) {
    return (
      <GoogleFlow
        microsoftAccount={account}
        lists={googleLists}
        includeCompleted={selection.includeCompleted}
        onBack={() => setGoogleLists(undefined)}
        headingRef={heading}
      />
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
      onContinueToGoogle={setGoogleLists}
      onDisconnect={() => void disconnect().catch(() => {})}
      onReconnect={() => void reconnect()}
      headingRef={heading}
    />
  )
}
