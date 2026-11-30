import { CalendarClock, ExternalLink } from 'lucide-react'
import { strings } from '../strings'

const t = strings.retirement
const DAY_MS = 86_400_000

/** Calendar days from the user's local today until the retirement date (0 on the day itself). */
export function daysLeft(now: Date, isoDate: string = t.date): number {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number]
  const target = Date.UTC(y, m - 1, d)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target - today) / DAY_MS)
}

/** "Microsoft To Do apps retire on 30 June 2027" with the official link (spec: start-page). */
export function RetirementNotice({ now = new Date() }: { now?: Date }) {
  const days = daysLeft(now)
  return (
    <p className="border-primary/30 bg-background/80 text-foreground inline-flex w-fit max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl border px-4 py-1.5 text-center text-sm shadow-sm backdrop-blur md:flex-nowrap md:rounded-full md:whitespace-nowrap">
      <CalendarClock aria-hidden className="text-primary size-4 shrink-0" />
      <span className="font-medium">{days > 0 ? t.notice(days) : t.retired}</span>
      <a
        href={t.url}
        target="_blank"
        rel="noreferrer"
        className="text-primary inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
      >
        {t.link}
        <ExternalLink aria-hidden className="size-3.5" />
      </a>
    </p>
  )
}
