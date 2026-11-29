import { useState } from 'react'
import { Discovery } from '@/core/engine'
import type { Account } from '@/core/ports'
import { type Step, Stepper } from '../layout/Stepper'
import { useServices } from '../services'
import { strings } from '../strings'
import { ChooseLists, type ListSelection } from './steps/ChooseLists'
import { ConnectGoogle } from './steps/ConnectGoogle'
import { ConnectMicrosoft } from './steps/ConnectMicrosoft'

export const STEPS: readonly Step[] = [
  { id: 'connect-microsoft', label: strings.steps.connectMicrosoft },
  { id: 'choose-lists', label: strings.steps.chooseLists },
  { id: 'connect-google', label: strings.steps.connectGoogle },
  { id: 'review', label: strings.steps.review },
  { id: 'migrate', label: strings.steps.migrate },
  { id: 'report', label: strings.steps.report },
]

const EMPTY_SELECTION: ListSelection = { chosen: new Map(), includeCompleted: true }

/** The migration wizard (spec: migration-run "Guided steps"). */
export function Wizard() {
  const { microsoft, todoReader } = useServices()
  const [step, setStep] = useState(0)
  const [account, setAccount] = useState<Account | undefined>(() => microsoft?.currentAccount())
  const [selection, setSelection] = useState<ListSelection>(EMPTY_SELECTION)
  // One discovery per connected Microsoft account; it caches what it read.
  const [discovery, setDiscovery] = useState<Discovery | undefined>(() =>
    account && todoReader ? new Discovery(todoReader) : undefined,
  )

  const changeAccount = (next: Account | undefined) => {
    setAccount(next)
    setSelection(EMPTY_SELECTION)
    setDiscovery(next && todoReader ? new Discovery(todoReader) : undefined)
    if (!next) setStep(0)
  }

  const reconnect = async () => {
    if (!microsoft) return
    try {
      await microsoft.signIn()
      await discovery?.restart()
    } catch {
      setStep(0) // the Microsoft step explains sign-in problems
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <Stepper steps={STEPS} current={step} />
      {step === 0 && (
        <ConnectMicrosoft
          auth={microsoft}
          account={account}
          onAccountChange={changeAccount}
          {...(discovery ? { onContinue: () => setStep(1) } : {})}
        />
      )}
      {step === 1 && discovery && (
        <ChooseLists
          discovery={discovery}
          selection={selection}
          onSelectionChange={setSelection}
          onReconnect={() => void reconnect()}
          onBack={() => setStep(0)}
          onContinue={() => setStep(2)}
        />
      )}
      {step === 2 && <ConnectGoogle onBack={() => setStep(1)} />}
    </div>
  )
}
