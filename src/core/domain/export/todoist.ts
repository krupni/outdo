import { strToU8, zipSync } from 'fflate'
import Papa from 'papaparse'
import { toGoogleDueDate } from '../mapping/dates'
import { mapTask } from '../mapping/task'
import type { Recurrence, SourceTask, Weekday } from '../models'
import {
  type ExportFile,
  type ExportList,
  type ExportOptions,
  fileName,
  type TextFile,
} from './types'

/**
 * Todoist's CSV import template (spec: "Todoist CSV follows Todoist's import
 * template", "…respects Todoist's limits"). Reference:
 * https://todoist.com/help/articles/format-a-csv-file-to-import-into-todoist-UVUXTmm6
 */

export const TODOIST_HEADER = [
  'TYPE',
  'CONTENT',
  'DESCRIPTION',
  'PRIORITY',
  'INDENT',
  'AUTHOR',
  'RESPONSIBLE',
  'DATE',
  'DATE_LANG',
  'TIMEZONE',
  'DURATION',
  'DURATION_UNIT',
  'meta',
  'DEADLINE',
  'DEADLINE_LANG',
  'IS_COLLAPSED',
] as const

/** Todoist rejects a project file with more task rows than this. */
export const TODOIST_MAX_TASKS = 300

const DAY_NAMES: Record<Weekday, string> = {
  sunday: 'sunday',
  monday: 'monday',
  tuesday: 'tuesday',
  wednesday: 'wednesday',
  thursday: 'thursday',
  friday: 'friday',
  saturday: 'saturday',
}
const WEEK_ORDER: Weekday[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const ORDINAL_INDEX = {
  first: '1st',
  second: '2nd',
  third: '3rd',
  fourth: '4th',
  last: 'last',
} as const

function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`
}

/**
 * Todoist's English recurring-date phrase, or undefined if it cannot be said
 * reliably (then the schedule stays in the description only). Bounded ranges
 * (until / N times) are not expressed, so they return undefined too.
 */
export function toTodoistRecurrence(
  recurrence: Recurrence,
  startDate?: string,
): string | undefined {
  if (recurrence.range.type !== 'noEnd') return undefined
  const p = recurrence.pattern
  let phrase: string | undefined
  switch (p.type) {
    case 'daily':
      phrase = p.interval === 1 ? 'every day' : `every ${p.interval} days`
      break
    case 'weekly': {
      const days = WEEK_ORDER.filter((d) => p.daysOfWeek.includes(d))
      const weekdays: Weekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
      if (days.length === 0) break
      if (p.interval === 1) {
        phrase =
          days.length === 5 && weekdays.every((d) => days.includes(d))
            ? 'every weekday'
            : `every ${days.map((d) => DAY_NAMES[d]).join(', ')}`
      } else if (days.length === 1 && days[0]) {
        phrase = `every ${p.interval} weeks on ${DAY_NAMES[days[0]]}`
      }
      break
    }
    case 'absoluteMonthly':
      if (p.interval === 1) phrase = `every ${ordinal(p.dayOfMonth)}`
      break
    case 'relativeMonthly':
      if (p.interval === 1 && p.daysOfWeek.length === 1 && p.daysOfWeek[0]) {
        phrase = `every ${ORDINAL_INDEX[p.index]} ${DAY_NAMES[p.daysOfWeek[0]]}`
      }
      break
    case 'absoluteYearly':
      if (p.interval === 1 && MONTHS[p.month - 1]) {
        phrase = `every ${MONTHS[p.month - 1]} ${ordinal(p.dayOfMonth)}`
      }
      break
    default:
      break
  }
  if (!phrase) return undefined
  return startDate ? `${phrase} starting ${startDate}` : phrase
}

type Row = Record<(typeof TODOIST_HEADER)[number], string>

function row(fields: Partial<Row>): Row {
  return Object.fromEntries(TODOIST_HEADER.map((h) => [h, fields[h] ?? ''])) as Row
}

/** A task and its subtasks: never split across files. */
function taskRows(task: SourceTask, timeZone: string): Row[] {
  // Same notes text as the Google migration, so both targets read alike.
  const { target } = mapTask(task, { subtasks: true, keepDetails: true, timeZone })
  const done = task.checklist.filter((item) => item.checked)
  const description = [
    target.notes,
    done.length > 0 ? `Done:\n${done.map((item) => `[x] ${item.text.trim()}`).join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
  const priority = task.importance === 'high' ? '1' : '4' // empty would mean p1
  const due = task.due ? toGoogleDueDate(task.due, timeZone) : undefined
  const recurring = task.recurrence ? toTodoistRecurrence(task.recurrence, due?.date) : undefined
  const date = recurring ?? (due ? (due.time ? `${due.date} ${due.time}` : due.date) : '')
  return [
    row({
      TYPE: 'task',
      CONTENT: target.title,
      DESCRIPTION: description,
      PRIORITY: priority,
      INDENT: '1',
      DATE: date,
      DATE_LANG: date ? 'en' : '',
    }),
    ...task.checklist
      .filter((item) => !item.checked)
      .map((item) =>
        row({ TYPE: 'task', CONTENT: item.text.trim(), PRIORITY: priority, INDENT: '2' }),
      ),
  ]
}

/** Splits groups into parts of at most `max` rows, keeping each group whole. */
export function splitGroups<T>(groups: T[][], max: number): T[][] {
  const parts: T[][] = []
  let current: T[] = []
  for (const group of groups) {
    if (current.length > 0 && current.length + group.length > max) {
      parts.push(current)
      current = []
    }
    current.push(...group)
  }
  if (current.length > 0 || parts.length === 0) parts.push(current)
  return parts
}

/** Safe, readable file name for a list. */
export function sanitizeName(name: string): string {
  const cleaned = [...name]
    .map((char) => (char.charCodeAt(0) < 32 ? ' ' : char))
    .join('')
    .replace(/[/\\:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
    .trim()
  return cleaned || 'List'
}

/** One CSV per list (or per 300-task part), completed tasks left out. */
export function toTodoistFiles(lists: readonly ExportList[], options: ExportOptions): TextFile[] {
  const used = new Map<string, number>()
  const files: TextFile[] = []
  for (const { list, tasks } of lists) {
    const open = tasks.filter((t) => t.status !== 'completed')
    const parts = splitGroups(
      open.map((t) => taskRows(t, options.timeZone)),
      TODOIST_MAX_TASKS,
    )
    let base = sanitizeName(list.name)
    const seen = used.get(base.toLowerCase()) ?? 0
    used.set(base.toLowerCase(), seen + 1)
    if (seen > 0) base = `${base} (${seen + 1})`
    parts.forEach((rows, i) => {
      const suffix = parts.length > 1 ? ` (part ${i + 1} of ${parts.length})` : ''
      files.push({
        name: `${base}${suffix}.csv`,
        mimeType: 'text/csv;charset=utf-8',
        // UTF-8 without BOM: a BOM would corrupt the TYPE header for Todoist.
        content: `${Papa.unparse({ fields: [...TODOIST_HEADER], data: rows.map((r) => TODOIST_HEADER.map((h) => r[h])) }, { newline: '\r\n' })}\r\n`,
      })
    })
  }
  return files
}

/** One file as-is, several in a zip (fflate). */
export function toTodoist(lists: readonly ExportList[], options: ExportOptions): ExportFile {
  const files = toTodoistFiles(lists, options)
  const [only] = files
  if (files.length === 1 && only) return only
  const archive = zipSync(Object.fromEntries(files.map((f) => [f.name, strToU8(f.content)])))
  return {
    name: fileName('todoist', options, 'relist-todoist', 'zip'),
    mimeType: 'application/zip',
    content: archive,
  }
}
