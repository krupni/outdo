import {
  Braces,
  CalendarCheck,
  CircleCheckBig,
  FileText,
  ListChecks,
  type LucideIcon,
  Sheet,
} from 'lucide-react'
import type { ExportFormat } from '@/core/domain'
import { strings } from './strings'

/** Where the selected lists go: Google Tasks or a file format (spec: destination-choice). */
export type DestinationId = 'google' | ExportFormat

export interface DestinationInfo {
  id: DestinationId
  icon: LucideIcon
  /** Full name, e.g. "iCalendar (.ics)". */
  name: string
  /** Name used in the main action, e.g. "Download iCalendar". */
  short: string
  hint: string
}

const ICONS: Record<DestinationId, LucideIcon> = {
  google: CircleCheckBig,
  csv: Sheet,
  json: Braces,
  markdown: FileText,
  ical: CalendarCheck,
  todoist: ListChecks,
}

/** Spec order: Google Tasks first, then the five file formats. */
const ORDER: readonly DestinationId[] = ['google', 'csv', 'json', 'markdown', 'ical', 'todoist']

/** One catalogue for the start page and the chooser, so they cannot drift. */
export const DESTINATIONS: readonly DestinationInfo[] = ORDER.map((id) => ({
  id,
  icon: ICONS[id],
  name: strings.destinations[id].name,
  short: strings.destinations[id].short,
  hint: strings.destinations[id].hint,
}))

export const DEFAULT_DESTINATION: DestinationId = 'csv'

export function isFileFormat(id: DestinationId): id is ExportFormat {
  return id !== 'google'
}
