/**
 * Provider-neutral domain models. Adapters convert Microsoft Graph and Google
 * Tasks payloads into these types; nothing outside an adapter sees a DTO.
 */

/** Calendar date, `YYYY-MM-DD`. */
export type IsoDate = string

/** Absolute instant, RFC 3339 / ISO 8601 with offset (e.g. `2026-03-10T08:00:00.000Z`). */
export type IsoInstant = string

/**
 * Wall-clock date and time in a named zone, as Microsoft Graph returns it
 * (`dateTimeTimeZone`). `timeZone` may be an IANA name, a Windows name
 * ("Pacific Standard Time") or "UTC".
 */
export interface ZonedDateTime {
  /** `YYYY-MM-DDTHH:mm:ss[.fffffff]`, no offset. */
  dateTime: string
  timeZone: string
}

// ---------------------------------------------------------------- source

export type SourceListKind = 'default' | 'flaggedEmails' | 'regular'

export interface SourceList {
  id: string
  name: string
  kind: SourceListKind
  /** Shared with or by the user. */
  shared: boolean
}

export type SourceTaskStatus =
  | 'notStarted'
  | 'inProgress'
  | 'completed'
  | 'waitingOnOthers'
  | 'deferred'

export type Importance = 'low' | 'normal' | 'high'

export type Weekday =
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'

export type WeekIndex = 'first' | 'second' | 'third' | 'fourth' | 'last'

export type RecurrencePattern =
  /** A pattern the source has but Relist cannot describe; still reported as a loss. */
  | { type: 'unknown'; interval: number }
  | { type: 'daily'; interval: number }
  | { type: 'weekly'; interval: number; daysOfWeek: Weekday[] }
  | { type: 'absoluteMonthly'; interval: number; dayOfMonth: number }
  | { type: 'relativeMonthly'; interval: number; daysOfWeek: Weekday[]; index: WeekIndex }
  | { type: 'absoluteYearly'; interval: number; month: number; dayOfMonth: number }
  | {
      type: 'relativeYearly'
      interval: number
      month: number
      daysOfWeek: Weekday[]
      index: WeekIndex
    }

export type RecurrenceRange =
  | { type: 'noEnd'; startDate?: IsoDate }
  | { type: 'endDate'; startDate?: IsoDate; endDate: IsoDate }
  | { type: 'numbered'; startDate?: IsoDate; numberOfOccurrences: number }

export interface Recurrence {
  pattern: RecurrencePattern
  range: RecurrenceRange
}

export interface TaskBody {
  content: string
  contentType: 'text' | 'html'
}

export interface ChecklistItem {
  id: string
  text: string
  checked: boolean
}

export interface LinkedResource {
  url: string
  name?: string
}

export interface SourceTask {
  id: string
  title: string
  body?: TaskBody
  status: SourceTaskStatus
  importance: Importance
  due?: ZonedDateTime
  /** When the user planned to start (Graph `startDateTime`). */
  start?: ZonedDateTime
  completedAt?: ZonedDateTime
  /** Present only when the reminder is switched on. */
  reminder?: ZonedDateTime
  recurrence?: Recurrence
  categories: string[]
  createdAt?: IsoInstant
  checklist: ChecklistItem[]
  links: LinkedResource[]
  /** File names only; attachment content is never read. */
  attachments: string[]
}

// ---------------------------------------------------------------- target

export type TargetTaskStatus = 'needsAction' | 'completed'

export interface TargetSubtask {
  /** Source checklist item id, used for stable operation keys. */
  sourceId: string
  title: string
  status: TargetTaskStatus
}

export interface TargetTask {
  title: string
  notes: string
  status: TargetTaskStatus
  due?: IsoDate
  completedAt?: IsoInstant
  subtasks: TargetSubtask[]
}

/** Where a migrated list goes in Google Tasks. */
export type ListTarget =
  | { kind: 'googleDefault' }
  | { kind: 'new'; title: string }
  | { kind: 'existing'; id: string; title: string }

export interface TargetListRef {
  id: string
  title: string
}

// ---------------------------------------------------------------- mapping

export interface MappingOptions {
  /** Checklist items become Google subtasks (true) or a checklist in notes (false). */
  subtasks: boolean
  /** Keep fields Google Tasks cannot store as a text block in notes. */
  keepDetails: boolean
  /**
   * IANA zone the user's To Do dates are meant in (usually the browser's).
   * Used when Graph returns dates converted to UTC.
   */
  timeZone: string
}

/** Fields that Google Tasks cannot represent losslessly. */
export type LossField =
  | 'title'
  | 'notes'
  | 'status'
  | 'dueTime'
  | 'startDate'
  | 'importance'
  | 'recurrence'
  | 'reminder'
  | 'categories'
  | 'createdAt'
  | 'links'
  | 'attachments'

export type LossHandling = 'keptAsText' | 'dropped' | 'truncated' | 'notCopied'

export interface LossNote {
  field: LossField
  handling: LossHandling
  /** How many items were affected (attachments, links); 1 otherwise. */
  count: number
}

export interface MappedTask {
  target: TargetTask
  losses: LossNote[]
}
