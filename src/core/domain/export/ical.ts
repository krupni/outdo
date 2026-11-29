import ICAL from 'ical.js'
import { toGoogleDueDate, zonedToInstant } from '../mapping/dates'
import type { Recurrence, SourceTask, SourceTaskStatus, Weekday, WeekIndex } from '../models'
import { opaqueId } from './ids'
import { formatLocal, SAFE_URL, STATUS_LABELS, taskView } from './task-view'
import { type ExportFile, type ExportList, type ExportOptions, fileName } from './types'

/**
 * iCalendar with VTODO (spec: "iCalendar follows RFC 5545"), built with
 * ical.js (Mozilla) which handles escaping and line folding (design.md).
 */

const ICAL_STATUS: Record<SourceTaskStatus, string> = {
  notStarted: 'NEEDS-ACTION',
  inProgress: 'IN-PROCESS',
  completed: 'COMPLETED',
  waitingOnOthers: 'NEEDS-ACTION',
  deferred: 'NEEDS-ACTION',
}
const PRIORITY = { high: 1, normal: 5, low: 9 } as const
const BYDAY: Record<Weekday, string> = {
  sunday: 'SU',
  monday: 'MO',
  tuesday: 'TU',
  wednesday: 'WE',
  thursday: 'TH',
  friday: 'FR',
  saturday: 'SA',
}
const SETPOS: Record<WeekIndex, number> = { first: 1, second: 2, third: 3, fourth: 4, last: -1 }

// ical.js folds after foldLength characters plus the leading space of the
// continuation line; 74 keeps every line within RFC 5545's 75 octets (ASCII).
// Set once here: Relist uses ical.js only for this export.
ICAL.foldLength = 74

/** Stable UID from source ids only — no account data. */
export function uid(...parts: string[]): string {
  return `${opaqueId(...parts)}@relist`
}

/** RFC 5545 RRULE for a To Do recurrence, or undefined if it cannot be expressed. */
export function toRRule(recurrence: Recurrence): ICAL.Recur | undefined {
  const p = recurrence.pattern
  const data: ConstructorParameters<typeof ICAL.Recur>[0] = { interval: p.interval }
  switch (p.type) {
    case 'daily':
      Object.assign(data, { freq: 'DAILY' })
      break
    case 'weekly':
      Object.assign(data, { freq: 'WEEKLY', byday: p.daysOfWeek.map((d) => BYDAY[d]) })
      break
    case 'absoluteMonthly':
      Object.assign(data, { freq: 'MONTHLY', bymonthday: [p.dayOfMonth] })
      break
    case 'relativeMonthly':
      Object.assign(data, {
        freq: 'MONTHLY',
        byday: p.daysOfWeek.map((d) => BYDAY[d]),
        bysetpos: [SETPOS[p.index]],
      })
      break
    case 'absoluteYearly':
      Object.assign(data, { freq: 'YEARLY', bymonth: [p.month], bymonthday: [p.dayOfMonth] })
      break
    case 'relativeYearly':
      Object.assign(data, {
        freq: 'YEARLY',
        bymonth: [p.month],
        byday: p.daysOfWeek.map((d) => BYDAY[d]),
        bysetpos: [SETPOS[p.index]],
      })
      break
    default:
      return undefined
  }
  const range = recurrence.range
  if (range.type === 'numbered') data.count = range.numberOfOccurrences
  if (range.type === 'endDate') data.until = ICAL.Time.fromDateString(range.endDate)
  return ICAL.Recur.fromData(data)
}

/** DUE/DTSTART: a DATE value, or a UTC DATE-TIME when there is a real time of day. */
function setDate(
  component: ICAL.Component,
  name: 'due' | 'dtstart',
  value: SourceTask['due'],
  zone: string,
) {
  if (!value) return
  const local = toGoogleDueDate(value, zone)
  if (!local) return
  if (!local.time) {
    const property = component.addPropertyWithValue(name, ICAL.Time.fromDateString(local.date))
    property.resetType('date')
    property.setValue(ICAL.Time.fromDateString(local.date))
    return
  }
  const instant = zonedToInstant(value)
  if (instant) component.addPropertyWithValue(name, ICAL.Time.fromJSDate(new Date(instant), true))
}

function utc(instant: string | undefined) {
  return instant ? ICAL.Time.fromJSDate(new Date(instant), true) : undefined
}

function vtodo(listId: string, task: SourceTask, options: ExportOptions, stamp: ICAL.Time) {
  const view = taskView(task, options.timeZone)
  const component = new ICAL.Component('vtodo')
  const id = uid(listId, task.id)
  component.addPropertyWithValue('uid', id)
  component.addPropertyWithValue('dtstamp', stamp)
  component.addPropertyWithValue('summary', view.title)
  component.addPropertyWithValue('status', ICAL_STATUS[task.status])
  component.addPropertyWithValue('priority', PRIORITY[task.importance])
  setDate(component, 'due', task.due, options.timeZone)
  setDate(component, 'dtstart', task.start, options.timeZone)
  const completed = utc(task.completedAt ? zonedToInstant(task.completedAt) : undefined)
  if (task.status === 'completed' && completed)
    component.addPropertyWithValue('completed', completed)
  const created = utc(task.createdAt)
  if (created) component.addPropertyWithValue('created', created)
  if (view.categories.length > 0) {
    component.addPropertyWithValue('categories', view.categories[0]).setValues(view.categories)
  }
  const firstLink = view.links.find((link) => SAFE_URL.test(link.url))
  if (firstLink) component.addPropertyWithValue('url', firstLink.url)

  const rrule = task.recurrence ? toRRule(task.recurrence) : undefined
  if (rrule) component.addPropertyWithValue('rrule', rrule)

  // Everything without a property, in the same words as the other exports.
  const extra = [
    ['waitingOnOthers', 'deferred'].includes(task.status)
      ? `Status: ${STATUS_LABELS[task.status]}`
      : '',
    view.due?.time ? `Due: ${formatLocal(view.due)}` : '',
    view.repeats && !rrule ? `Repeats: ${view.repeats}` : '',
    ...view.links.map((link) => `Link: ${link.name ? `${link.name} — ` : ''}${link.url}`),
    view.attachments.length > 0 ? `Attachments (not copied): ${view.attachments.join(', ')}` : '',
    // Subtasks are separate VTODOs, but not every app shows them.
    ...view.checklist.map((item) => `[${item.checked ? 'x' : ' '}] ${item.text}`),
  ].filter(Boolean)
  const description = [view.notes, extra.join('\n')].filter(Boolean).join('\n\n')
  if (description) component.addPropertyWithValue('description', description)

  if (task.reminder) {
    const trigger = utc(zonedToInstant(task.reminder))
    if (trigger) {
      const alarm = new ICAL.Component('valarm')
      alarm.addPropertyWithValue('action', 'DISPLAY')
      alarm.addPropertyWithValue('description', view.title || 'Reminder')
      const property = alarm.addPropertyWithValue('trigger', trigger)
      property.resetType('date-time')
      property.setValue(trigger)
      component.addSubcomponent(alarm)
    }
  }

  const children = task.checklist.map((item) => {
    const child = new ICAL.Component('vtodo')
    child.addPropertyWithValue('uid', uid(listId, task.id, item.id))
    child.addPropertyWithValue('dtstamp', stamp)
    child.addPropertyWithValue('summary', item.text.trim())
    child.addPropertyWithValue('status', item.checked ? 'COMPLETED' : 'NEEDS-ACTION')
    child.addPropertyWithValue('related-to', id).setParameter('reltype', 'PARENT')
    return child
  })
  return [component, ...children]
}

export function toICalendar(lists: readonly ExportList[], options: ExportOptions): ExportFile {
  const calendar = new ICAL.Component('vcalendar')
  calendar.addPropertyWithValue('prodid', '-//Relist//Microsoft To Do export//EN')
  calendar.addPropertyWithValue('version', '2.0')
  calendar.addPropertyWithValue('calscale', 'GREGORIAN')
  const stamp = ICAL.Time.fromJSDate(new Date(options.exportedAt), true)
  for (const { list, tasks } of lists) {
    for (const task of tasks) {
      for (const component of vtodo(list.id, task, options, stamp)) {
        if (component.name === 'vtodo') component.addPropertyWithValue('categories', list.name)
        calendar.addSubcomponent(component)
      }
    }
  }
  return {
    name: fileName('ical', options),
    mimeType: 'text/calendar;charset=utf-8',
    content: `${calendar.toString().replace(/\r?\n/g, '\r\n')}\r\n`,
  }
}
