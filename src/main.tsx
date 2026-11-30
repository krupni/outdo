import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { startAnalytics } from '@/app/analytics'
import { createServices } from '@/app/composition'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

// Compiled out entirely when the build has no token (ADR 0014).
if (import.meta.env.PROD && import.meta.env.VITE_CF_ANALYTICS_TOKEN) startAnalytics()

const services = await createServices()

createRoot(root).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
)
