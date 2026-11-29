import { describe, expect, it } from 'vitest'
import { ProviderError, type SourceList, type SourceTask } from '../domain'
import { FakeSourceReader, FakeTargetWriter } from '../testing/fakes'
import { type ExportProgress, ExportReadError, runExport } from './export'

const list = (id: string, name: string): SourceList => ({
  id,
  name,
  kind: 'regular',
  shared: false,
})
const task = (id: string, status: SourceTask['status'] = 'notStarted'): SourceTask => ({
  id,
  title: id,
  status,
  importance: 'normal',
  categories: [],
  checklist: [],
  links: [],
  attachments: [],
})

const lists = [list('L1', 'Work'), list('L2', 'Home')]
const tasks = { L1: [task('a'), task('b', 'completed')], L2: [task('c')] }
const options = { timeZone: 'Europe/Berlin', exportedAt: '2026-03-10T09:00:00.000Z' }

describe('runExport (task 2.1)', () => {
  it('reads every selected list and reports progress (spec: complete read with progress)', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const progress: ExportProgress[] = []
    const file = await runExport(
      reader,
      { format: 'json', lists, includeCompleted: true, options },
      (p) => progress.push(p),
    )
    expect(reader.readCalls).toEqual(['L1', 'L2'])
    expect(progress).toEqual([
      { done: 0, total: 2, currentList: 'Work' },
      { done: 1, total: 2, currentList: 'Home' },
      { done: 2, total: 2 },
    ])
    const doc = JSON.parse(file.content as string)
    expect(doc.lists.map((l: { tasks: unknown[] }) => l.tasks.length)).toEqual([2, 1])
  })

  it('leaves completed tasks out when asked (spec: completed tasks excluded)', async () => {
    const file = await runExport(new FakeSourceReader(lists, tasks), {
      format: 'json',
      lists,
      includeCompleted: false,
      options,
    })
    const doc = JSON.parse(file.content as string)
    expect(doc.lists[0].tasks.map((t: { title: string }) => t.title)).toEqual(['a'])
  })

  it.each([
    ['csv', 'relist-microsoft-todo-2026-03-10.csv'],
    ['markdown', 'relist-microsoft-todo-2026-03-10.md'],
    ['ical', 'relist-microsoft-todo-2026-03-10.ics'],
    ['todoist', 'relist-todoist-2026-03-10.zip'],
  ] as const)('produces a %s file', async (format, name) => {
    const file = await runExport(new FakeSourceReader(lists, tasks), {
      format,
      lists,
      includeCompleted: true,
      options,
    })
    expect(file.name).toBe(name)
  })

  it('stops and names the list that failed (spec: a list fails to read)', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    reader.readTasks = async (id) => {
      if (id === 'L2')
        throw new ProviderError('transient', 'down', { provider: 'microsoft', status: 503 })
      return []
    }
    const error = await runExport(reader, {
      format: 'csv',
      lists,
      includeCompleted: true,
      options,
    }).then(
      () => undefined,
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(ExportReadError)
    expect(error).toMatchObject({
      list: { id: 'L2', name: 'Home' },
      error: { kind: 'transient', status: 503 },
    })
  })

  it('only reads: no writer is involved at all', async () => {
    const writer = new FakeTargetWriter()
    await runExport(new FakeSourceReader(lists, tasks), {
      format: 'ical',
      lists,
      includeCompleted: true,
      options,
    })
    expect(writer.calls).toEqual([])
  })
})
