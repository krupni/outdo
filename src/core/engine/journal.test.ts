import { describe, expect, it } from 'vitest'
import { MemoryJournalStore } from '../testing/fakes'
import { Journal, keys, operationKey } from './journal'

const accounts = { source: 'ms-account', target: 'google-account' }

describe('operationKey', () => {
  it('is stable and opaque', () => {
    const key = operationKey(['AAMkADRmZjk-list', 'task-42'])
    expect(key).toBe(operationKey(['AAMkADRmZjk-list', 'task-42']))
    expect(key).toMatch(/^op2-[0-9a-f]{32}$/)
    expect(key).not.toContain('AAMkADRmZjk')
  })

  it('differs when any part differs, including how parts are split', () => {
    expect(
      new Set([operationKey(['ab', 'c']), operationKey(['a', 'bc']), operationKey(['abc'])]).size,
    ).toBe(3)
  })

  it('separates lists, tasks, subtasks and accounts', () => {
    const all = [
      keys.list(accounts, 'L1'),
      keys.task(accounts, 'L1', 'T1'),
      keys.subtask(accounts, 'L1', 'T1', 'S1'),
      keys.task({ ...accounts, target: 'other-google' }, 'L1', 'T1'),
    ]
    expect(new Set(all).size).toBe(all.length)
  })

  it('has no collisions across many tasks', () => {
    const generated = new Set<string>()
    for (let i = 0; i < 20_000; i++) generated.add(keys.task(accounts, 'list', `task-${i}`))
    expect(generated.size).toBe(20_000)
  })
})

describe('Journal', () => {
  const key = keys.task(accounts, 'L1', 'T1')

  it('tracks pending and created operations, and can be cleared', () => {
    const journal = new Journal(new MemoryJournalStore())
    expect(journal.lookup(key)).toBeUndefined()
    journal.markPending(key, 1_772_359_200_000)
    expect(journal.lookup(key)).toEqual({ state: 'pending', since: 1_772_359_200_000 })
    journal.record(key, 'g-1')
    expect(journal.lookup(key)).toEqual({ state: 'created', id: 'g-1' })
    journal.clear()
    expect(journal.lookup(key)).toBeUndefined()
  })

  it.each(['javascript:alert(1)', '../../lists', 'id with spaces', 'pending:soon', ''])(
    'ignores tampered storage value %j',
    (value) => {
      const store = new MemoryJournalStore()
      store.set(key, value)
      expect(new Journal(store).lookup(key)).toBeUndefined()
    },
  )

  it('refuses to record an id that does not look like a Google id', () => {
    expect(() => new Journal(new MemoryJournalStore()).record(key, '<script>')).toThrow()
  })
})
