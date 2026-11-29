import { createContext, type ReactNode, useContext } from 'react'
import type { Services } from './composition'

const ServicesContext = createContext<Services>({})

export function ServicesProvider({
  services,
  children,
}: {
  services: Services
  children: ReactNode
}) {
  return <ServicesContext value={services}>{children}</ServicesContext>
}

/** Ports built by the composition root (fakes in tests). */
export function useServices(): Services {
  return useContext(ServicesContext)
}
