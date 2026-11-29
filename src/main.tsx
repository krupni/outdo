import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { createServices } from '@/app/composition'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

const services = await createServices()

createRoot(root).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
)
