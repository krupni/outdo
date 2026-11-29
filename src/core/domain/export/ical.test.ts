import ICAL from 'ical.js'
import { describe, expect, it } from 'vitest'
import type { RecurrencePattern, RecurrenceRange } from '../models'
import {
  doneTask,
  emptyList,
  lists,
  options,
  richTask,
  task,
  travelList,
} from './__fixtures__/lists'
import { toICalendar, toRRule, uid } from './ical'

const text = (content: string | Uint8Array) =>
  typeof content === 'string' ? content : new TextDecoder().decode(content)

function parse() {
  const file = toICalendar(lists, options)
  const calendar = new ICAL.Component(ICAL.parse(text(file.content)))
  const todos = calendar.getAllSubcomponents('vtodo')
  const bySummary = (summary: string) => {
    const found = todos.find((t) => t.getFirstPropertyValue('summary') === summary)
    if (!found) throw new Error(`no VTODO ${summary}`)
    return found
  }
  return { file, calendar, todos, bySummary }
}

describe('toICalendar (task 1.5)', () => {
  it('parses back with one VTODO per task and checklist item (spec: importable file)', () => {
    const { file, calendar, todos } = parse()
    expect(file.name).toBe('relist-microsoft-todo-2026-03-10.ics')
    expect(calendar.getFirstPropertyValue('version')).toBe('2.0')
    expect(todos).toHaveLength(4) // 2 tasks + 2 checklist items
  })

  it('maps summary, status, priority, dates, categories and description', () => {
    const rich = parse().bySummary('Plan the trip')
    expect(rich.getFirstPropertyValue('status')).toBe('IN-PROCESS')
    expect(rich.getFirstPropertyValue('priority')).toBe(1)
    const due = rich.getFirstProperty('due')
    expect(due?.type).toBe('date')
    expect(String(due?.getFirstValue())).toBe('2026-03-10')
    expect(String(rich.getFirstPropertyValue('dtstart'))).toBe('2026-03-02')
    const categories = rich.getAllProperties('categories').flatMap((p) => p.getValues())
    expect(categories).toEqual(expect.arrayContaining(['Travel', 'Family']))
    expect(rich.getFirstPropertyValue('url')).toBe('https://example.com/booking')
    const description = String(rich.getFirstPropertyValue('description'))
    expect(description).toContain('Book hotel')
    expect(description).toContain('Attachments (not copied): ticket.pdf')
    expect(description).toContain('[x] milk')
    expect(String(rich.getFirstPropertyValue('created'))).toBe('2026-01-05T22:30:00Z')
  })

  it('writes the weekly recurrence as an RRULE (spec: weekly recurring task)', () => {
    const rrule = parse().bySummary('Plan the trip').getFirstPropertyValue('rrule')
    expect(String(rrule)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH')
  })

  it('turns an enabled reminder into a VALARM', () => {
    const alarm = parse().bySummary('Plan the trip').getFirstSubcomponent('valarm')
    expect(alarm?.getFirstPropertyValue('action')).toBe('DISPLAY')
    expect(String(alarm?.getFirstPropertyValue('trigger'))).toBe('2026-03-08T07:00:00Z')
  })

  it('relates checklist items to their task', () => {
    const { bySummary } = parse()
    const milk = bySummary('milk')
    const related = milk.getFirstProperty('related-to')
    expect(related?.getFirstValue()).toBe(uid('L1', 'rich'))
    expect(related?.getParameter('reltype')).toBe('PARENT')
    expect(milk.getFirstPropertyValue('status')).toBe('COMPLETED')
    expect(bySummary('bread').getFirstPropertyValue('status')).toBe('NEEDS-ACTION')
  })

  it('marks completed tasks with their completion time', () => {
    const done = parse().bySummary(doneTask.title)
    expect(done.getFirstPropertyValue('status')).toBe('COMPLETED')
    expect(String(done.getFirstPropertyValue('completed'))).toBe('2026-02-01T08:00:00Z')
    expect(done.getFirstPropertyValue('priority')).toBe(5)
  })

  it('uses stable UIDs without account data', () => {
    expect(uid('L1', 'rich')).toBe(uid('L1', 'rich'))
    expect(uid('L1', 'rich')).toMatch(/^[0-9a-f]{32}@relist$/)
    expect(text(toICalendar(lists, options).content)).not.toContain('rich@')
  })

  it('escapes special characters and folds long lines (RFC 5545)', () => {
    const long = 'x'.repeat(200)
    const file = toICalendar(
      [{ list: emptyList, tasks: [task('t', { title: `a, b; c\\ d ${long}` })] }],
      options,
    )
    const content = text(file.content)
    expect(content).toContain('SUMMARY:a\\, b\\; c\\\\ d')
    expect(content.split('\r\n').every((line) => line.length <= 75)).toBe(true)
  })

  it('keeps a real due time as a UTC date-time', () => {
    const file = toICalendar(
      [
        {
          list: emptyList,
          tasks: [task('t', { due: { dateTime: '2026-03-10T14:30:00', timeZone: 'UTC' } })],
        },
      ],
      options,
    )
    const todo = new ICAL.Component(ICAL.parse(text(file.content))).getFirstSubcomponent('vtodo')
    expect(String(todo?.getFirstPropertyValue('due'))).toBe('2026-03-10T14:30:00Z')
  })

  it('is valid for the rich fixture as a whole', () => {
    expect(() =>
      ICAL.parse(text(toICalendar([{ list: travelList, tasks: [richTask] }], options).content)),
    ).not.toThrow()
  })
})

describe('toRRule', () => {
  const rule = (pattern: RecurrencePattern, range: RecurrenceRange = { type: 'noEnd' }) =>
    toRRule({ pattern, range })?.toString()

  it.each<[string, RecurrencePattern, RecurrenceRange | undefined, string]>([
    ['daily', { type: 'daily', interval: 1 }, undefined, 'FREQ=DAILY'],
    [
      'every 3 days, 5 times',
      { type: 'daily', interval: 3 },
      { type: 'numbered', numberOfOccurrences: 5 },
      'FREQ=DAILY;COUNT=5;INTERVAL=3',
    ],
    [
      'monthly on the 15th',
      { type: 'absoluteMonthly', interval: 1, dayOfMonth: 15 },
      undefined,
      'FREQ=MONTHLY;BYMONTHDAY=15',
    ],
    [
      'last Friday monthly',
      { type: 'relativeMonthly', interval: 1, daysOfWeek: ['friday'], index: 'last' },
      undefined,
      'FREQ=MONTHLY;BYDAY=FR;BYSETPOS=-1',
    ],
    [
      'yearly on March 10, until',
      { type: 'absoluteYearly', interval: 1, month: 3, dayOfMonth: 10 },
      { type: 'endDate', endDate: '2030-12-31' },
      'FREQ=YEARLY;BYMONTHDAY=10;BYMONTH=3;UNTIL=20301231',
    ],
    [
      '4th Thursday of November',
      { type: 'relativeYearly', interval: 1, month: 11, daysOfWeek: ['thursday'], index: 'fourth' },
      undefined,
      'FREQ=YEARLY;BYDAY=TH;BYMONTH=11;BYSETPOS=4',
    ],
  ])('%s', (_name, pattern, range, expected) => {
    const actual = rule(pattern, range)
    expect(actual?.split(';').sort()).toEqual(expected.split(';').sort())
  })

  it('returns undefined for an unknown pattern', () => {
    expect(rule({ type: 'unknown', interval: 1 })).toBeUndefined()
  })
})

describe('URL property', () => {
  it('only uses web or mail links', () => {
    const file = toICalendar(
      [
        {
          list: travelList,
          tasks: [
            task('t', {
              links: [
                { url: 'javascript:alert(1)' },
                { url: 'mailto:someone@example.com', name: 'Mail' },
              ],
            }),
            task('u', { links: [{ url: 'data:text/html,x' }] }),
          ],
        },
      ],
      options,
    )
    const todos = new ICAL.Component(ICAL.parse(text(file.content))).getAllSubcomponents('vtodo')
    expect(todos.map((t) => t.getFirstPropertyValue('url'))).toEqual([
      'mailto:someone@example.com',
      null,
    ])
  })
})
