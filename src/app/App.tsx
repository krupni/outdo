import type { Services } from './composition'
import { AppShell } from './layout/AppShell'
import { type Step, Stepper } from './layout/Stepper'
import { ServicesProvider, useServices } from './services'
import { strings } from './strings'
import { ThemeProvider } from './theme/ThemeProvider'
import { ConnectMicrosoft } from './wizard/steps/ConnectMicrosoft'

const STEPS: readonly Step[] = [
  { id: 'connect-microsoft', label: strings.steps.connectMicrosoft },
  { id: 'choose-lists', label: strings.steps.chooseLists },
  { id: 'connect-google', label: strings.steps.connectGoogle },
  { id: 'review', label: strings.steps.review },
  { id: 'migrate', label: strings.steps.migrate },
  { id: 'report', label: strings.steps.report },
]

export function App({ services = {} }: { services?: Services }) {
  return (
    <ThemeProvider>
      <ServicesProvider services={services}>
        <AppShell>
          <Wizard />
        </AppShell>
      </ServicesProvider>
    </ThemeProvider>
  )
}

function Wizard() {
  const { microsoft } = useServices()
  return (
    <div className="flex flex-col gap-8">
      <Stepper steps={STEPS} current={0} />
      <ConnectMicrosoft auth={microsoft} />
    </div>
  )
}
