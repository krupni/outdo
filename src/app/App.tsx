import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AppShell } from './layout/AppShell'
import { type Step, Stepper } from './layout/Stepper'
import { strings } from './strings'
import { ThemeProvider } from './theme/ThemeProvider'

const STEPS: readonly Step[] = [
  { id: 'connect-microsoft', label: strings.steps.connectMicrosoft },
  { id: 'choose-lists', label: strings.steps.chooseLists },
  { id: 'connect-google', label: strings.steps.connectGoogle },
  { id: 'review', label: strings.steps.review },
  { id: 'migrate', label: strings.steps.migrate },
  { id: 'report', label: strings.steps.report },
]

export function App() {
  return (
    <ThemeProvider>
      <AppShell>
        <div className="flex flex-col gap-8">
          <Stepper steps={STEPS} current={0} />
          <Card>
            <CardHeader>
              <CardTitle>{strings.steps.connectMicrosoft}</CardTitle>
              <CardDescription>{strings.comingSoon}</CardDescription>
            </CardHeader>
            <CardContent />
          </Card>
        </div>
      </AppShell>
    </ThemeProvider>
  )
}
