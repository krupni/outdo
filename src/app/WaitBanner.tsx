import { Hourglass } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useServices } from './services'
import { strings } from './strings'
import type { WaitNotices } from './waits'

const NO_WAITS = { subscribe: () => () => {}, getSnapshot: () => undefined }

/** Shows while an HTTP client waits before trying again (spec: "Throttled by the server"). */
export function WaitBanner({ waits }: { waits?: WaitNotices }) {
  const services = useServices()
  const store = waits ?? services.waits ?? NO_WAITS
  const notice = useSyncExternalStore(store.subscribe, store.getSnapshot)
  if (!notice) return null
  const provider = strings.waits.providers[notice.provider]
  const seconds = Math.max(1, Math.round(notice.delayMs / 1000))
  return (
    <Alert role="status">
      <Hourglass aria-hidden />
      <AlertDescription>
        {notice.reason === 'throttled'
          ? strings.waits.throttled(provider, seconds)
          : strings.waits.transient(provider, seconds)}
      </AlertDescription>
    </Alert>
  )
}
