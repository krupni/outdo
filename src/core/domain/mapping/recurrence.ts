import type { Recurrence, RecurrencePattern, RecurrenceRange, Weekday, WeekIndex } from '../models'

/**
 * Google Tasks has no recurrence, so a To Do schedule is kept as one line of
 * text in the notes, e.g. "weekly on Monday" or "every 2 months on the last
 * Friday, until 2026-12-31".
 */

const WEEK_ORDER: Weekday[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

function listDays(days: Weekday[]): string {
  const sorted = WEEK_ORDER.filter((day) => days.includes(day))
  const weekdays: Weekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
  if (sorted.length === 5 && weekdays.every((day) => sorted.includes(day))) return 'weekdays'
  if (sorted.length === 7) return 'every day of the week'
  const names = sorted.map(capitalize)
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

function every(interval: number, unit: string, adverb: string): string {
  return interval > 1 ? `every ${interval} ${unit}s` : adverb
}

const monthName = (month: number) => MONTHS[month - 1] ?? `month ${month}`

function describePattern(pattern: RecurrencePattern): string {
  switch (pattern.type) {
    case 'unknown':
      return 'on a custom schedule'
    case 'daily':
      return every(pattern.interval, 'day', 'daily')
    case 'weekly':
      return `${every(pattern.interval, 'week', 'weekly')} on ${listDays(pattern.daysOfWeek)}`
    case 'absoluteMonthly':
      return `${every(pattern.interval, 'month', 'monthly')} on day ${pattern.dayOfMonth}`
    case 'relativeMonthly':
      return `${every(pattern.interval, 'month', 'monthly')} on the ${relative(pattern.index, pattern.daysOfWeek)}`
    case 'absoluteYearly':
      return `${every(pattern.interval, 'year', 'yearly')} on ${monthName(pattern.month)} ${pattern.dayOfMonth}`
    case 'relativeYearly':
      return `${every(pattern.interval, 'year', 'yearly')} on the ${relative(pattern.index, pattern.daysOfWeek)} of ${monthName(pattern.month)}`
  }
}

function relative(index: WeekIndex, days: Weekday[]): string {
  return `${index} ${listDays(days)}`
}

function describeRange(range: RecurrenceRange): string {
  switch (range.type) {
    case 'noEnd':
      return ''
    case 'endDate':
      return `, until ${range.endDate}`
    case 'numbered':
      return range.numberOfOccurrences === 1 ? ', once' : `, ${range.numberOfOccurrences} times`
  }
}

export function recurrenceToText(recurrence: Recurrence): string {
  return describePattern(recurrence.pattern) + describeRange(recurrence.range)
}
