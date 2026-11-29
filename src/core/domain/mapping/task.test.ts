import { describe, expect, it } from 'vitest'
import type { MappingOptions, SourceTask } from '../models'
import { GOOGLE_LIMITS, METADATA_HEADER, mapTask, TRUNCATED_MARKER, truncate } from './task'

const options: MappingOptions = { subtasks: true, keepDetails: true, timeZone: 'Europe/Berlin' }

function task(overrides: Partial<SourceTask> = {}): SourceTask {
  return {
    id: 'task-1',
    title: 'Buy groceries',
    status: 'notStarted',
    importance: 'normal',
    categories: [],
    checklist: [],
    links: [],
    attachments: [],
    ...overrides,
  }
}

describe('mapTask — title and notes', () => {
  it('maps a plain task without adding anything', () => {
    const { target, losses } = mapTask(task(), options)
    expect(target).toEqual({
      title: 'Buy groceries',
      notes: '',
      status: 'needsAction',
      subtasks: [],
    })
    expect(losses).toEqual([])
  })

  it('converts an HTML body to plain text (spec: HTML body)', () => {
    const body = {
      contentType: 'html' as const,
      content: '<p>For the party:</p><ul><li>cake</li></ul>',
    }
    expect(mapTask(task({ body }), options).target.notes).toBe('For the party:\n- cake')
  })

  it('trims a plain-text body', () => {
    const body = { contentType: 'text' as const, content: '  remember the receipt \n' }
    expect(mapTask(task({ body }), options).target.notes).toBe('remember the receipt')
  })
})

describe('mapTask — status and dates', () => {
  it('maps a completed task with its completion instant (spec: completed task)', () => {
    const { target } = mapTask(
      task({
        status: 'completed',
        completedAt: { dateTime: '2026-03-10T08:00:00.0000000', timeZone: 'UTC' },
      }),
      options,
    )
    expect(target.status).toBe('completed')
    expect(target.completedAt).toBe('2026-03-10T08:00:00.000Z')
  })

  it.each([
    ['waitingOnOthers', 'Status: Waiting on others'],
    ['inProgress', 'Status: In progress'],
    ['deferred', 'Status: Deferred'],
  ] as const)(
    'keeps %s as text and leaves the task open (spec: waiting on others)',
    (status, line) => {
      const { target, losses } = mapTask(task({ status }), options)
      expect(target.status).toBe('needsAction')
      expect(target.notes).toBe(`${METADATA_HEADER}\n${line}`)
      expect(losses).toEqual([{ field: 'status', handling: 'keptAsText', count: 1 }])
    },
  )

  it('sets the due date and keeps a real due time in notes', () => {
    const { target, losses } = mapTask(
      task({ due: { dateTime: '2026-03-10T14:30:00.0000000', timeZone: 'UTC' } }),
      options,
    )
    expect(target.due).toBe('2026-03-10')
    expect(target.notes).toContain('Due time: 15:30 (Europe/Berlin)')
    expect(losses).toContainEqual({ field: 'dueTime', handling: 'keptAsText', count: 1 })
  })

  it('treats UTC-converted midnight as a date only', () => {
    const { target } = mapTask(
      task({ due: { dateTime: '2026-03-09T23:00:00.0000000', timeZone: 'UTC' } }),
      options,
    )
    expect(target.due).toBe('2026-03-10')
    expect(target.notes).toBe('')
  })
})

describe('mapTask — checklist', () => {
  const checklist = [
    { id: 'c1', text: 'milk', checked: true },
    { id: 'c2', text: 'bread', checked: false },
  ]

  it('turns checklist items into subtasks in order', () => {
    expect(mapTask(task({ checklist }), options).target.subtasks).toEqual([
      { sourceId: 'c1', title: 'milk', status: 'completed' },
      { sourceId: 'c2', title: 'bread', status: 'needsAction' },
    ])
  })

  it('appends a text checklist when subtasks are off (spec: subtasks off)', () => {
    const { target } = mapTask(
      task({ checklist, body: { contentType: 'text', content: 'From the shop' } }),
      { ...options, subtasks: false },
    )
    expect(target.subtasks).toEqual([])
    expect(target.notes).toBe('From the shop\n\n[x] milk\n[ ] bread')
  })
})

describe('mapTask — fields without a Google equivalent', () => {
  const rich = task({
    importance: 'high',
    start: { dateTime: '2026-03-01T23:00:00.0000000', timeZone: 'UTC' },
    recurrence: {
      pattern: { type: 'weekly', interval: 1, daysOfWeek: ['monday'] },
      range: { type: 'noEnd' },
    },
    reminder: { dateTime: '2026-03-10T07:00:00.0000000', timeZone: 'UTC' },
    categories: ['Home', 'Errands'],
    createdAt: '2026-01-05T22:30:00.1234567Z',
    links: [{ url: 'https://example.com/order/42', name: 'Order' }],
    attachments: ['receipt.pdf', 'photo.jpg'],
  })

  it('writes a metadata block (spec: important recurring task)', () => {
    const { target } = mapTask(rich, options)
    expect(target.notes).toBe(
      [
        METADATA_HEADER,
        'Starts: 2026-03-02',
        'Important',
        'Repeats: weekly on Monday',
        'Reminder: 2026-03-10 08:00 (Europe/Berlin)',
        'Categories: Home, Errands',
        'Created: 2026-01-05',
        'Link: Order — https://example.com/order/42',
        'Attachments (not copied): receipt.pdf, photo.jpg',
      ].join('\n'),
    )
  })

  it('reports every lossy field', () => {
    expect(mapTask(rich, options).losses).toEqual([
      { field: 'startDate', handling: 'keptAsText', count: 1 },
      { field: 'importance', handling: 'keptAsText', count: 1 },
      { field: 'recurrence', handling: 'keptAsText', count: 1 },
      { field: 'reminder', handling: 'keptAsText', count: 1 },
      { field: 'categories', handling: 'keptAsText', count: 1 },
      { field: 'createdAt', handling: 'keptAsText', count: 1 },
      { field: 'links', handling: 'keptAsText', count: 1 },
      { field: 'attachments', handling: 'notCopied', count: 2 },
    ])
  })

  it('adds no block and reports drops when details are off (spec: metadata disabled)', () => {
    const { target, losses } = mapTask(rich, { ...options, keepDetails: false })
    expect(target.notes).toBe('')
    expect(losses.filter((loss) => loss.field !== 'attachments')).toEqual(
      expect.arrayContaining([
        { field: 'importance', handling: 'dropped', count: 1 },
        { field: 'recurrence', handling: 'dropped', count: 1 },
      ]),
    )
    expect(
      losses.every((loss) => loss.handling === 'dropped' || loss.field === 'attachments'),
    ).toBe(true)
  })

  it('keeps status as a plain line, without a metadata block, when details are off', () => {
    const { target } = mapTask(task({ status: 'deferred', importance: 'high' }), {
      ...options,
      keepDetails: false,
    })
    expect(target.notes).toBe('Status: Deferred')
    expect(target.notes).not.toContain(METADATA_HEADER)
  })
})

describe('mapTask — start date', () => {
  it('keeps the start date in notes and the due date as due (spec: task with a start date)', () => {
    const { target, losses } = mapTask(
      task({
        start: { dateTime: '2026-03-02T00:00:00.0000000', timeZone: 'Pacific Standard Time' },
        due: { dateTime: '2026-03-10T00:00:00.0000000', timeZone: 'Pacific Standard Time' },
      }),
      options,
    )
    expect(target.due).toBe('2026-03-10')
    expect(target.notes).toBe(`${METADATA_HEADER}\nStarts: 2026-03-02`)
    expect(losses).toEqual([{ field: 'startDate', handling: 'keptAsText', count: 1 }])
  })

  it('drops the start date when details are off', () => {
    const { target, losses } = mapTask(
      task({ start: { dateTime: '2026-03-02T00:00:00', timeZone: 'UTC' } }),
      { ...options, keepDetails: false },
    )
    expect(target.notes).toBe('')
    expect(losses).toEqual([{ field: 'startDate', handling: 'dropped', count: 1 }])
  })
})

describe('mapTask — length limits', () => {
  it('truncates a very long title and keeps it in full in notes (spec: very long title)', () => {
    const title = 'x'.repeat(GOOGLE_LIMITS.title + 50)
    const { target, losses } = mapTask(task({ title }), options)
    expect(target.title.length).toBeLessThanOrEqual(GOOGLE_LIMITS.title)
    expect(target.title.endsWith(TRUNCATED_MARKER)).toBe(true)
    expect(target.notes.startsWith(`Full title: ${title}`)).toBe(true)
    expect(losses).toContainEqual({ field: 'title', handling: 'truncated', count: 1 })
  })

  it('shortens the body, not the metadata, when notes are too long', () => {
    const { target, losses } = mapTask(
      task({ importance: 'high', body: { contentType: 'text', content: 'y'.repeat(10_000) } }),
      options,
    )
    expect(target.notes.length).toBeLessThanOrEqual(GOOGLE_LIMITS.notes)
    expect(target.notes).toContain(TRUNCATED_MARKER)
    expect(target.notes.endsWith(`${METADATA_HEADER}\nImportant`)).toBe(true)
    expect(losses).toContainEqual({ field: 'notes', handling: 'truncated', count: 1 })
  })
})

describe('mapTask — edge cases', () => {
  it('keeps the metadata even when the title alone is longer than the notes limit', () => {
    const title = 'z'.repeat(GOOGLE_LIMITS.notes + 100)
    const { target } = mapTask(task({ title, importance: 'high' }), options)
    expect(target.notes.length).toBeLessThanOrEqual(GOOGLE_LIMITS.notes)
    expect(target.notes.endsWith(`${METADATA_HEADER}\nImportant`)).toBe(true)
  })

  it('reports truncated checklist items', () => {
    const checklist = [{ id: 'c1', text: 'w'.repeat(GOOGLE_LIMITS.title + 1), checked: false }]
    const { target, losses } = mapTask(task({ checklist }), options)
    expect(target.subtasks[0]?.title.length).toBeLessThanOrEqual(GOOGLE_LIMITS.title)
    expect(losses).toContainEqual({ field: 'title', handling: 'truncated', count: 1 })
  })

  it('puts the checklist before the metadata block', () => {
    const checklist = [{ id: 'c1', text: 'milk', checked: true }]
    const { target } = mapTask(task({ checklist, importance: 'high' }), {
      ...options,
      subtasks: false,
    })
    expect(target.notes).toBe(`[x] milk\n\n${METADATA_HEADER}\nImportant`)
  })
})

describe('truncate', () => {
  it('leaves short text alone', () => {
    expect(truncate('short', 10)).toBe('short')
  })

  it('never splits an emoji', () => {
    // 20 - " [truncated]".length = 8 units: 7 letters + half an emoji.
    const result = truncate(`${'a'.repeat(7)}${'😀'.repeat(8)}`, 20)
    expect(result).toBe(`${'a'.repeat(7)} ${TRUNCATED_MARKER}`)
  })

  it('cuts without a marker when the limit is shorter than the marker', () => {
    expect(truncate('abcdefghijklmnop', 5)).toBe('abcde')
    expect(truncate('ab😀cd', 3)).toBe('ab')
  })
})
