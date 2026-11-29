import type { Services } from './composition'
import { AppShell } from './layout/AppShell'
import { ServicesProvider } from './services'
import { ThemeProvider } from './theme/ThemeProvider'
import { Wizard } from './wizard/Wizard'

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
