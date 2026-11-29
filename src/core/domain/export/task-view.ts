import {
  instantToLocalDate,
  type LocalDateTime,
  toGoogleDueDate,
  toLocalDateTime,
  zonedToInstant,
} from '../mapping/dates'
import { htmlToText } from '../mapping/html'
import { recurrenceToText } from '../mapping/recurrence'
import type { SourceTask, SourceTaskStatus } from '../models'

/**
 * One task as people read it, shared by the CSV, Markdown and iCalendar
 * exports so they say the same thing as the Google notes (same helpers).
 */
export interface TaskView {
  title: string
  status: string
  completed: boolean
  importance: string
  due?: LocalDateTime
  start?: LocalDateTime
  /** `YYYY-MM-DD HH:mm (Zone)` */
  reminder?: string
  repeats?: string
  /** `YYYY-MM-DD HH:mm (Zone)` */
  completedAt?: string
  categories: string[]
  notes: string
  checklist: { text: string; checked: boolean }[]
  links: { url: string; name?: string }[]
  attachments: string[]
  created?: string
}

/** Links an app may open: no `javascript:` or `data:` URLs become clickable. */
export const SAFE_URL = /^(https?|mailto):/i

export const STATUS_LABELS: Record<SourceTaskStatus, string> = {
  notStarted: 'Not started',
  inProgress: 'In progress',
  completed: 'Completed',
  waitingOnOthers: 'Waiting on others',
  deferred: 'Deferred',
}

const IMPORTANCE_LABELS = { low: 'Low', normal: 'Normal', high: 'High' } as const

export function formatLocal(value: LocalDateTime | undefined): string {
  if (!value) return ''
  return value.time
    ? `${value.date} ${value.time}${value.zone ? ` (${value.zone})` : ''}`
    : value.date
}

export function taskView(task: SourceTask, timeZone: string): TaskView {
  const reminder = task.reminder ? toLocalDateTime(task.reminder, timeZone) : undefined
  const completedInstant = task.completedAt ? zonedToInstant(task.completedAt) : undefined
  const completedAt = completedInstant
    ? toLocalDateTime({ dateTime: completedInstant.slice(0, 19), timeZone: 'UTC' }, timeZone)
    : undefined
  const due = task.due ? toGoogleDueDate(task.due, timeZone) : undefined
  const start = task.start ? toGoogleDueDate(task.start, timeZone) : undefined
  const created = task.createdAt ? instantToLocalDate(task.createdAt, timeZone) : undefined
  const notes = task.body
    ? task.body.contentType === 'html'
      ? htmlToText(task.body.content)
      : task.body.content.trim()
    : ''
  return {
    title: task.title.trim(),
    status: STATUS_LABELS[task.status],
    completed: task.status === 'completed',
    importance: IMPORTANCE_LABELS[task.importance],
    ...(due ? { due } : {}),
    ...(start ? { start } : {}),
    ...(reminder ? { reminder: formatLocal(reminder) } : {}),
    ...(task.recurrence ? { repeats: recurrenceToText(task.recurrence) } : {}),
    ...(completedAt ? { completedAt: formatLocal(completedAt) } : {}),
    categories: [...task.categories],
    notes,
    checklist: task.checklist.map((item) => ({ text: item.text.trim(), checked: item.checked })),
    links: task.links.map((link) => ({ ...link })),
    attachments: [...task.attachments],
    ...(created ? { created } : {}),
  }
}
