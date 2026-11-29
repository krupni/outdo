import { describe, expect, it } from 'vitest'
import type { Recurrence, RecurrencePattern } from '../models'
import { recurrenceToText } from './recurrence'

const forever = (pattern: RecurrencePattern): Recurrence => ({ pattern, range: { type: 'noEnd' } })

describe('recurrenceToText', () => {
  it.each<[string, RecurrencePattern, string]>([
    ['an unknown pattern', { type: 'unknown', interval: 1 }, 'on a custom schedule'],
    ['daily', { type: 'daily', interval: 1 }, 'daily'],
    ['every 3 days', { type: 'daily', interval: 3 }, 'every 3 days'],
    [
      'weekly on one day',
      { type: 'weekly', interval: 1, daysOfWeek: ['monday'] },
      'weekly on Monday',
    ],
    [
      'weekly on several days, in week order',
      { type: 'weekly', interval: 2, daysOfWeek: ['friday', 'monday', 'wednesday'] },
      'every 2 weeks on Monday, Wednesday and Friday',
    ],
    [
      'weekdays',
      {
        type: 'weekly',
        interval: 1,
        daysOfWeek: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      },
      'weekly on weekdays',
    ],
    [
      'monthly on a day',
      { type: 'absoluteMonthly', interval: 1, dayOfMonth: 15 },
      'monthly on day 15',
    ],
    [
      'monthly on a relative day',
      { type: 'relativeMonthly', interval: 3, daysOfWeek: ['friday'], index: 'last' },
      'every 3 months on the last Friday',
    ],
    [
      'yearly on a date',
      { type: 'absoluteYearly', interval: 1, month: 3, dayOfMonth: 10 },
      'yearly on March 10',
    ],
    [
      'yearly on a relative day',
      { type: 'relativeYearly', interval: 1, month: 11, daysOfWeek: ['thursday'], index: 'fourth' },
      'yearly on the fourth Thursday of November',
    ],
  ])('%s', (_name, pattern, text) => {
    expect(recurrenceToText(forever(pattern))).toBe(text)
  })

  it.each<[string, Recurrence['range'], string]>([
    [
      'end date',
      { type: 'endDate', startDate: '2026-01-01', endDate: '2026-12-31' },
      'daily, until 2026-12-31',
    ],
    ['number of times', { type: 'numbered', numberOfOccurrences: 10 }, 'daily, 10 times'],
    ['a single occurrence', { type: 'numbered', numberOfOccurrences: 1 }, 'daily, once'],
  ])('describes a range with %s', (_name, range, text) => {
    expect(recurrenceToText({ pattern: { type: 'daily', interval: 1 }, range })).toBe(text)
  })
})
