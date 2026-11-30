import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startAnalytics } from '@/app/analytics'
import { AppShell } from '@/app/layout/AppShell'
import { PRIVACY, TERMS } from '@/app/legal/content'
import { LegalPage } from '@/app/legal/LegalPage'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import './index.css'

// Entry of privacy.html and terms.html: no sign-in libraries, no requests
// beyond the site's own files (spec: legal-pages).
const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')
const doc = document.body.dataset.page === 'terms' ? TERMS : PRIVACY
// Compiled out entirely when the build has no token (ADR 0014).
if (import.meta.env.PROD && import.meta.env.VITE_CF_ANALYTICS_TOKEN) startAnalytics()

createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <AppShell>
        <LegalPage document={doc} />
      </AppShell>
    </ThemeProvider>
  </StrictMode>,
)
