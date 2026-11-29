import { describe, expect, it } from 'vitest'
import {
  type ListMapping,
  mapLists,
  resolveConflict,
  type SourceList,
  type SourceTask,
} from '../domain'
import { keys } from './journal'
import { type PlanOptions, plan } from './plan'

const accounts = { source: 'ms', target: 'g' }
const options: PlanOptions = {
  subtasks: true,
  keepDetails: true,
  timeZone: 'Europe/Berlin',
  includeCompleted: true,
}

const list = (id: string, name: string, kind: SourceList['kind'] = 'regular'): SourceList => ({
  id,
  name,
  kind,
  shared: false,
})

function task(id: string, overrides: Partial<SourceTask> = {}): SourceTask {
  return {
    id,
    title: `Task ${id}`,
    status: 'notStarted',
    importance: 'normal',
    categories: [],
    checklist: [],
    links: [],
    attachments: [],
    ...overrides,
  }
}

function mapping(source: SourceList, existing = [{ id: 'g-0', title: 'My Tasks' }]): ListMapping {
  const [result] = mapLists([source], existing)
  if (!result) throw new Error('fixture')
  return result
}

describe('plan', () => {
  it('keeps source order and gives every operation a stable key', () => {
    const work = list('L1', 'Work')
    const result = plan({
      accounts,
      options,
      lists: [
        {
          mapping: mapping(work),
          tasks: [
            task('T1', { checklist: [{ id: 'C1', text: 'step', checked: false }] }),
            task('T2'),
          ],
        },
      ],
    })
    const [planned] = result.lists
    expect(planned?.key).toBe(keys.list(accounts, 'L1'))
    expect(planned?.tasks.map((t) => t.sourceId)).toEqual(['T1', 'T2'])
    expect(planned?.tasks[0]?.key).toBe(keys.task(accounts, 'L1', 'T1'))
    expect(planned?.tasks[0]?.subtasks).toEqual([
      {
        key: keys.subtask(accounts, 'L1', 'T1', 'C1'),
        sourceId: 'C1',
        payload: { title: 'step', notes: '', status: 'needsAction' },
      },
    ])
    expect(planned?.tasks[1]?.payload).toEqual({
      title: 'Task T2',
      notes: '',
      status: 'needsAction',
    })
  })

  it('excludes completed tasks and their subtasks when asked (spec: exclude completed)', () => {
    const tasks = [
      task('open'),
      task('done', {
        status: 'completed',
        checklist: [{ id: 'C1', text: 'x', checked: true }],
      }),
    ]
    const withCompleted = plan({
      accounts,
      options,
      lists: [{ mapping: mapping(list('L', 'A')), tasks }],
    })
    const without = plan({
      accounts,
      options: { ...options, includeCompleted: false },
      lists: [{ mapping: mapping(list('L', 'A')), tasks }],
    })
    expect(withCompleted.totals).toMatchObject({ tasks: 2, subtasks: 1 })
    expect(without.totals).toMatchObject({ tasks: 1, subtasks: 0 })
    expect(without.lists[0]?.tasks.map((t) => t.sourceId)).toEqual(['open'])
  })

  it('does not count list creation for default and merged lists', () => {
    const existing = [
      { id: 'g-0', title: 'My Tasks' },
      { id: 'g-1', title: 'Groceries' },
    ]
    const merged = resolveConflict(mapping(list('L2', 'Groceries'), existing), 'mergeIntoExisting')
    const result = plan({
      accounts,
      options,
      lists: [
        { mapping: mapping(list('L1', 'Tasks', 'default')), tasks: [task('T1')] },
        { mapping: merged, tasks: [task('T2')] },
        { mapping: mapping(list('L3', 'New one')), tasks: [task('T3')] },
      ],
    })
    expect(result.lists.map((l) => l.target)).toEqual([
      { kind: 'googleDefault' },
      { kind: 'existing', id: 'g-1', title: 'Groceries' },
      { kind: 'new', title: 'New one' },
    ])
    expect(result.totals).toEqual({
      lists: 3,
      newLists: 1,
      tasks: 3,
      subtasks: 0,
      writeRequests: 4,
    })
  })

  it('flags selected lists that would create Google lists with the same name', () => {
    const result = plan({
      accounts,
      options,
      lists: [
        { mapping: mapping(list('L1', 'Ideas')), tasks: [] },
        { mapping: mapping(list('L2', ' ideas ')), tasks: [] },
        { mapping: mapping(list('L3', 'Other')), tasks: [] },
      ],
    })
    expect(result.lists.map((l) => l.duplicateName)).toEqual([true, true, false])
  })

  it('totals losses by kind (spec: review shows losses)', () => {
    const recurring = {
      pattern: { type: 'daily' as const, interval: 1 },
      range: { type: 'noEnd' as const },
    }
    const result = plan({
      accounts,
      options,
      lists: [
        {
          mapping: mapping(list('L1', 'A')),
          tasks: [
            task('T1', { recurrence: recurring }),
            task('T2', { recurrence: recurring }),
            task('T3', { recurrence: recurring, attachments: ['a.pdf'] }),
          ],
        },
      ],
    })
    expect(result.losses).toEqual(
      expect.arrayContaining([
        { field: 'recurrence', handling: 'keptAsText', count: 1, tasks: 3, items: 3 },
        { field: 'attachments', handling: 'notCopied', count: 1, tasks: 1, items: 1 },
      ]),
    )
  })

  it('rejects an unknown time zone', () => {
    expect(() =>
      plan({ accounts, options: { ...options, timeZone: 'Mars/Olympus' }, lists: [] }),
    ).toThrow(RangeError)
  })
})
