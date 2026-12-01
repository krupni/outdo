import { Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DESTINATIONS } from '../destinations'
import { strings } from '../strings'

const LISTS = [
  { name: 'Groceries', tasks: '18 tasks' },
  { name: 'Home renovation', tasks: '42 tasks' },
]

/**
 * A static picture of the lists-and-destination screen, built from the same
 * pieces as the app so it follows the theme. Decorative: hidden from
 * assistive technology and not focusable (spec: start-page).
 */
export function AppPreview({
  google = true,
  className,
}: {
  /** False in builds without Google Tasks: the preview shows the file formats only. */
  google?: boolean
  className?: string
}) {
  return (
    <div
      aria-hidden
      inert
      data-testid="app-preview"
      className={cn(
        'bg-card overflow-hidden rounded-2xl border shadow-xl select-none',
        'shadow-primary/10',
        className,
      )}
    >
      <div className="bg-muted/60 flex items-center gap-2 border-b px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-red-400/80" />
        <span className="size-2.5 rounded-full bg-amber-400/80" />
        <span className="size-2.5 rounded-full bg-emerald-400/80" />
        <span className="bg-background text-muted-foreground mx-auto rounded-md px-3 py-0.5 text-[11px]">
          outdo
        </span>
      </div>
      <div className="flex flex-col gap-4 p-5 text-left">
        <p className="text-base font-semibold tracking-tight">{strings.choose.title}</p>
        <div className="flex flex-col divide-y rounded-xl border">
          {LISTS.map((list) => (
            <div key={list.name} className="flex items-center gap-3 px-3 py-2">
              <span className="bg-primary text-primary-foreground flex size-4 items-center justify-center rounded text-[10px]">
                ✓
              </span>
              <span className="text-sm font-medium">{list.name}</span>
              <span className="text-muted-foreground ml-auto text-xs">{list.tasks}</span>
            </div>
          ))}
        </div>
        <p className="text-sm font-semibold">{strings.choose.destinationTitle}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {DESTINATIONS.filter(({ id }) => google || id !== 'google').map(
            ({ id, icon: Icon, short }) => (
              <div
                key={id}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs',
                  id === 'csv' && 'border-primary bg-brand-soft ring-primary ring-1',
                )}
              >
                <Icon className="text-primary size-3.5 shrink-0" />
                <span className="truncate font-medium">{short}</span>
              </div>
            ),
          )}
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2">
          <span className="text-muted-foreground text-xs">
            {strings.chooseLists.summary(2, 60)}
          </span>
          <span className="bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium">
            <Download className="size-3.5" />
            {strings.choose.download('CSV')}
          </span>
        </div>
      </div>
    </div>
  )
}
