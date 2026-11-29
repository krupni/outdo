import { strFromU8, unzipSync } from 'fflate'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import type { RecurrencePattern, RecurrenceRange } from '../models'
import { emptyList, options, richTask, task, travelList } from './__fixtures__/lists'
import {
  sanitizeName,
  splitGroups,
  TODOIST_HEADER,
  toTodoist,
  toTodoistFiles,
  toTodoistRecurrence,
} from './todoist'

const text = (content: string | Uint8Array) =>
  typeof content === 'string' ? content : new TextDecoder().decode(content)

function rows(content: string | Uint8Array) {
  const [header, ...data] = Papa.parse<string[]>(text(content), { skipEmptyLines: true }).data
  return {
    header,
    data: data.map((r) => Object.fromEntries(TODOIST_HEADER.map((h, i) => [h, r[i] ?? '']))),
  }
}

describe('toTodoistRecurrence (task 1.6)', () => {
  const phrase = (
    pattern: RecurrencePattern,
    range: RecurrenceRange = { type: 'noEnd' },
    start?: string,
  ) => toTodoistRecurrence({ pattern, range }, start)

  it.each<[string, RecurrencePattern, string]>([
    ['daily', { type: 'daily', interval: 1 }, 'every day'],
    ['every 3 days', { type: 'daily', interval: 3 }, 'every 3 days'],
    ['weekly on one day', { type: 'weekly', interval: 1, daysOfWeek: ['monday'] }, 'every monday'],
    [
      'weekly on several days',
      { type: 'weekly', interval: 1, daysOfWeek: ['thursday', 'monday'] },
      'every monday, thursday',
    ],
    [
      'weekdays',
      {
        type: 'weekly',
        interval: 1,
        daysOfWeek: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      },
      'every weekday',
    ],
    [
      'every 2 weeks on one day',
      { type: 'weekly', interval: 2, daysOfWeek: ['friday'] },
      'every 2 weeks on friday',
    ],
    ['monthly on a day', { type: 'absoluteMonthly', interval: 1, dayOfMonth: 15 }, 'every 15th'],
    ['monthly on the 22nd', { type: 'absoluteMonthly', interval: 1, dayOfMonth: 22 }, 'every 22nd'],
    [
      'monthly on a weekday',
      { type: 'relativeMonthly', interval: 1, daysOfWeek: ['friday'], index: 'last' },
      'every last friday',
    ],
    [
      'third tuesday',
      { type: 'relativeMonthly', interval: 1, daysOfWeek: ['tuesday'], index: 'third' },
      'every 3rd tuesday',
    ],
    ['yearly', { type: 'absoluteYearly', interval: 1, month: 3, dayOfMonth: 10 }, 'every mar 10th'],
  ])('%s → %s', (_name, pattern, expected) => {
    expect(phrase(pattern)).toBe(expected)
  })

  it('adds the start date from the due date (spec: due date and recurrence)', () => {
    expect(
      phrase({ type: 'weekly', interval: 1, daysOfWeek: ['monday'] }, undefined, '2026-03-10'),
    ).toBe('every monday starting 2026-03-10')
  })

  it.each<[string, RecurrencePattern, RecurrenceRange | undefined]>([
    [
      'several days every 2 weeks',
      { type: 'weekly', interval: 2, daysOfWeek: ['monday', 'thursday'] },
      undefined,
    ],
    ['every 2 months', { type: 'absoluteMonthly', interval: 2, dayOfMonth: 1 }, undefined],
    [
      'relative yearly',
      { type: 'relativeYearly', interval: 1, month: 11, daysOfWeek: ['thursday'], index: 'fourth' },
      undefined,
    ],
    ['unknown', { type: 'unknown', interval: 1 }, undefined],
    ['bounded range', { type: 'daily', interval: 1 }, { type: 'numbered', numberOfOccurrences: 3 }],
  ])('leaves %s to the description', (_name, pattern, range) => {
    expect(phrase(pattern, range)).toBeUndefined()
  })
})

describe('toTodoistFiles (task 1.7)', () => {
  it('uses the template header, UTF-8 without BOM', () => {
    const [file] = toTodoistFiles([{ list: travelList, tasks: [richTask] }], options)
    const content = text(file?.content ?? '')
    expect(content.startsWith('TYPE,CONTENT,')).toBe(true)
    expect(rows(content).header).toEqual([...TODOIST_HEADER])
    expect(file?.name).toBe('Travel.csv')
  })

  it('maps priority and never leaves it empty (spec: priority mapping)', () => {
    const [file] = toTodoistFiles(
      [
        {
          list: travelList,
          tasks: [task('a', { importance: 'high' }), task('b'), task('c', { importance: 'low' })],
        },
      ],
      options,
    )
    const priorities = rows(file?.content ?? '').data.map((r) => r.PRIORITY)
    expect(priorities).toEqual(['1', '4', '4'])
  })

  it('puts open checklist items as subtasks and checked ones in the description (spec)', () => {
    const [file] = toTodoistFiles([{ list: travelList, tasks: [richTask] }], options)
    const data = rows(file?.content ?? '').data
    expect(data.map((r) => [r.TYPE, r.CONTENT, r.INDENT])).toEqual([
      ['task', 'Plan the trip', '1'],
      ['task', 'bread', '2'],
    ])
    expect(data[0]?.DESCRIPTION).toContain('Done:\n[x] milk')
    expect(data[0]?.DESCRIPTION).toContain('Book hotel')
    expect(data[0]?.DESCRIPTION).toContain('Repeats: every 2 weeks on Monday and Thursday')
  })

  it('writes due date and recurrence in DATE (spec: due date and recurrence)', () => {
    const weekly = task('w', {
      due: { dateTime: '2026-03-10T00:00:00', timeZone: 'UTC' },
      recurrence: {
        pattern: { type: 'weekly', interval: 1, daysOfWeek: ['monday'] },
        range: { type: 'noEnd' },
      },
    })
    const plain = task('p', { due: { dateTime: '2026-03-12T00:00:00', timeZone: 'UTC' } })
    const [file] = toTodoistFiles(
      [{ list: travelList, tasks: [weekly, plain, task('none')] }],
      options,
    )
    expect(rows(file?.content ?? '').data.map((r) => [r.DATE, r.DATE_LANG])).toEqual([
      ['every monday starting 2026-03-10', 'en'],
      ['2026-03-12', 'en'],
      ['', ''],
    ])
  })

  it('leaves completed tasks out', () => {
    const [file] = toTodoistFiles(
      [{ list: travelList, tasks: [task('open'), task('done', { status: 'completed' })] }],
      options,
    )
    expect(rows(file?.content ?? '').data.map((r) => r.CONTENT)).toEqual(['open'])
  })

  it('splits a large list into 300-task parts (spec: large list)', () => {
    const many = Array.from({ length: 450 }, (_, i) => task(`t${i}`))
    const files = toTodoistFiles([{ list: travelList, tasks: many }], options)
    expect(files.map((f) => f.name)).toEqual([
      'Travel (part 1 of 2).csv',
      'Travel (part 2 of 2).csv',
    ])
    expect(files.map((f) => rows(f.content).data.length)).toEqual([300, 150])
  })

  it('never separates subtasks from their task', () => {
    const groups = [Array(250).fill('a'), Array(80).fill('b'), Array(10).fill('c')]
    const parts = splitGroups(groups, 300)
    expect(parts.map((p) => p.length)).toEqual([250, 90])
  })

  it('makes file names safe and unique', () => {
    expect(sanitizeName('Work / Home: "Q1"?')).toBe('Work Home Q1')
    expect(sanitizeName('a\\b\u0007c')).toBe('a b c')
    expect(sanitizeName('   ')).toBe('List')
    const files = toTodoistFiles(
      [
        { list: { ...travelList, id: 'x' }, tasks: [task('1')] },
        { list: { ...travelList, id: 'y' }, tasks: [task('2')] },
      ],
      options,
    )
    expect(files.map((f) => f.name)).toEqual(['Travel.csv', 'Travel (2).csv'])
  })
})

describe('toTodoist packaging (task 1.8)', () => {
  it('downloads a single file as-is', () => {
    const file = toTodoist([{ list: travelList, tasks: [task('a')] }], options)
    expect(file.name).toBe('Travel.csv')
    expect(typeof file.content).toBe('string')
  })

  it('zips several files with one CSV per list (spec: several Todoist files)', () => {
    const file = toTodoist(
      [
        { list: travelList, tasks: [task('a')] },
        { list: emptyList, tasks: [task('b')] },
        { list: { ...travelList, id: 'L3', name: 'Home' }, tasks: [task('c')] },
      ],
      options,
    )
    expect(file.name).toBe('relist-todoist-2026-03-10.zip')
    expect(file.mimeType).toBe('application/zip')
    const entries = unzipSync(file.content as Uint8Array)
    expect(Object.keys(entries).sort()).toEqual(['Empty.csv', 'Home.csv', 'Travel.csv'])
    expect(strFromU8(entries['Home.csv'] ?? new Uint8Array())).toContain('task,c,')
  })
})
