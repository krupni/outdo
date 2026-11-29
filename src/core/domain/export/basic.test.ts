import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { emptyList, lists, options, richTask, task, travelList } from './__fixtures__/lists'
import { CSV_HEADER, neutralizeFormula, toCsv } from './csv'
import { opaqueId } from './ids'
import { JSON_FORMAT, toJson } from './json'
import { escapeMarkdown, toMarkdown } from './markdown'
import { fileName } from './types'

const text = (content: string | Uint8Array) =>
  typeof content === 'string' ? content : new TextDecoder().decode(content)

describe('fileName (task 1.1)', () => {
  it.each([
    ['json', 'relist-microsoft-todo-2026-03-10.json'],
    ['csv', 'relist-microsoft-todo-2026-03-10.csv'],
    ['markdown', 'relist-microsoft-todo-2026-03-10.md'],
    ['ical', 'relist-microsoft-todo-2026-03-10.ics'],
  ] as const)('%s → %s (spec: file name)', (format, name) => {
    expect(fileName(format, options)).toBe(name)
  })

  it('uses the date in the user zone', () => {
    expect(fileName('csv', { timeZone: 'Asia/Tokyo', exportedAt: '2026-03-10T20:00:00Z' })).toBe(
      'relist-microsoft-todo-2026-03-11.csv',
    )
  })
})

describe('toJson (task 1.2)', () => {
  it('keeps every field with its original value (spec: round-trip fields)', () => {
    const file = toJson(lists, options)
    const doc = JSON.parse(text(file.content))
    expect(doc).toMatchObject({ format: JSON_FORMAT, version: 1, exportedAt: options.exportedAt })
    expect(doc.lists[0].tasks[0]).toEqual({
      ...richTask,
      id: opaqueId('L1', 'rich'),
      checklist: richTask.checklist.map((item) => ({
        ...item,
        id: opaqueId('L1', 'rich', item.id),
      })),
    })
    expect(doc.lists[1]).toEqual({
      id: opaqueId('L2'),
      name: 'Empty',
      kind: 'regular',
      shared: true,
      tasks: [],
    })
    expect(file.mimeType).toBe('application/json')
  })

  it('contains no account data, not even Microsoft ids (spec: local and private)', () => {
    const content = text(toJson(lists, options).content)
    expect(content).not.toMatch(/account|token|@outlook|homeAccountId/i)
    for (const id of ['"L1"', '"L2"', '"rich"', '"c1"', '"c2"']) expect(content).not.toContain(id)
  })

  it('keeps hashed ids stable across exports', () => {
    expect(text(toJson(lists, options).content)).toBe(text(toJson(lists, options).content))
    expect(opaqueId('L1', 'rich')).toMatch(/^[0-9a-f]{32}$/)
    expect(opaqueId('L1', 'rich')).not.toBe(opaqueId('L2', 'rich'))
  })
})

describe('toCsv (task 1.3)', () => {
  const parse = (content: string) =>
    Papa.parse<string[]>(content.replace(/^﻿/, ''), { skipEmptyLines: true }).data

  it('has a BOM, the header and one row per task', () => {
    const file = toCsv(lists, options)
    const content = text(file.content)
    expect(content.startsWith('﻿')).toBe(true)
    const [header, ...rows] = parse(content)
    expect(header).toEqual([...CSV_HEADER])
    expect(rows).toHaveLength(2)
  })

  it('renders readable values in the right columns', () => {
    const [, rich] = parse(text(toCsv(lists, options).content))
    const row = Object.fromEntries(CSV_HEADER.map((h, i) => [h, rich?.[i]]))
    expect(row).toMatchObject({
      List: 'Travel',
      Title: 'Plan the trip',
      Status: 'In progress',
      Importance: 'High',
      'Due date': '2026-03-10',
      'Due time': '',
      'Start date': '2026-03-02',
      Reminder: '2026-03-08 08:00 (Europe/Berlin)',
      Repeats: 'every 2 weeks on Monday and Thursday',
      Categories: 'Travel; Family',
      Notes: 'Book hotel\nCall "Anna", then Bob',
      Checklist: '[x] milk; [ ] bread',
      Links: 'Booking <https://example.com/booking>',
      Attachments: 'ticket.pdf',
      Created: '2026-01-05',
    })
  })

  it('keeps commas, quotes and line breaks in one cell (spec)', () => {
    const [, rich] = parse(text(toCsv(lists, options).content))
    expect(rich?.[CSV_HEADER.indexOf('Notes')]).toBe('Book hotel\nCall "Anna", then Bob')
  })

  it.each(['=SUM(A1)', '+1', '-2', '@cmd'])(
    'neutralizes a formula-like title %j (spec: formula injection)',
    (title) => {
      const file = toCsv([{ list: travelList, tasks: [task('t', { title })] }], options)
      const [, row] = parse(text(file.content))
      expect(row?.[1]).toBe(`'${title}`)
    },
  )

  it('neutralizes every formula prefix, including tab and carriage return', () => {
    for (const value of ['=1', '+1', '-1', '@x', '\tx', '\rx']) {
      expect(neutralizeFormula(value)).toBe(`'${value}`)
    }
    expect(neutralizeFormula('Buy milk')).toBe('Buy milk')
    expect(neutralizeFormula('-')).toBe("'-")
  })

  it('neutralizes formulas behind leading spaces (some spreadsheets trim them)', () => {
    expect(neutralizeFormula(' =1+1')).toBe("' =1+1")
    const file = toCsv(
      [{ list: { ...emptyList, name: '  @SUM(A1)' }, tasks: [task('t')] }],
      options,
    )
    const [, row] = parse(text(file.content))
    expect(row?.[0]).toBe("'  @SUM(A1)")
  })

  it('neutralizes formula-like categories too (not only titles)', () => {
    const file = toCsv(
      [{ list: emptyList, tasks: [task('t', { categories: ['=HYPERLINK("x")'] })] }],
      options,
    )
    const [, row] = parse(text(file.content))
    expect(row?.[CSV_HEADER.indexOf('Categories')]).toBe(`'=HYPERLINK("x")`)
  })
})

describe('toMarkdown (task 1.4)', () => {
  it('renders lists as headings and tasks as checkboxes with nested checklist (spec)', () => {
    const content = text(toMarkdown(lists, options).content)
    expect(content).toContain('# Travel')
    expect(content).toContain('- [ ] Plan the trip')
    expect(content).toContain('  - [x] milk\n  - [ ] bread')
    expect(content).toContain('- [x] Renew passport')
    expect(content).toContain('  - Due: 2026-03-10')
    expect(content).toContain('  - Repeats: every 2 weeks on Monday and Thursday')
    expect(content).toContain('  - Link: [Booking](<https://example.com/booking>)')
    expect(content).toContain('  > Book hotel')
    expect(content).toContain('# Empty\n\n_No tasks._')
  })

  it('keeps unsafe links unclickable and never renders HTML from notes', () => {
    const content = text(
      toMarkdown(
        [
          {
            list: emptyList,
            tasks: [
              task('t', {
                links: [{ url: 'javascript:alert(1)', name: 'Click' }],
                body: { contentType: 'text', content: 'see <img src=x onerror=alert(1)>' },
              }),
            ],
          },
        ],
        options,
      ).content,
    )
    expect(content).toContain('  - Link: Click (javascript:alert(1))')
    expect(content).not.toContain('](<javascript:')
    expect(content).toContain('  > see \\<img src=x onerror=alert(1)\\>')
  })

  it('escapes Markdown syntax in titles', () => {
    expect(escapeMarkdown('Fix *bold* [link] #tag')).toBe('Fix \\*bold\\* \\[link\\] \\#tag')
    expect(escapeMarkdown('- not a bullet')).toBe('\\- not a bullet')
    expect(escapeMarkdown('1. not a list')).toBe('1\\. not a list')
    const file = toMarkdown(
      [{ list: emptyList, tasks: [task('t', { title: '<b>x</b>' })] }],
      options,
    )
    expect(text(file.content)).toContain('- [ ] \\<b\\>x\\</b\\>')
  })
})
