import { describe, expect, it } from 'vitest'
import { JOURNAL_PREFIX, LocalStorageJournal } from './local-storage-journal'

/** Minimal Web Storage for Node tests. */
class MemoryStorage implements Storage {
  private readonly data = new Map<string, string>()
  failWrites = false

  get length() {
    return this.data.size
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null
  }
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new DOMException('Quota exceeded', 'QuotaExceededError')
    this.data.set(key, String(value))
  }
  removeItem(key: string) {
    this.data.delete(key)
  }
  clear() {
    this.data.clear()
  }
  entries() {
    return Object.fromEntries(this.data)
  }
}

const key = 'op2-0123456789abcdef0123456789abcdef'

describe('LocalStorageJournal', () => {
  it('stores exactly the key → value pair under its prefix, nothing else', () => {
    const storage = new MemoryStorage()
    const journal = new LocalStorageJournal(storage)
    journal.set(key, 'pending:1772359200000')
    journal.set(key, 'g-task-1')
    expect(storage.entries()).toEqual({ [`${JOURNAL_PREFIX}${key}`]: 'g-task-1' })
    expect(journal.get(key)).toBe('g-task-1')
    expect(journal.get('op2-unknown')).toBeUndefined()
  })

  it('clears only its own entries and keeps other app data', () => {
    const storage = new MemoryStorage()
    storage.setItem('relist-theme', 'dark')
    const journal = new LocalStorageJournal(storage)
    for (let i = 0; i < 5; i++) journal.set(`op2-${i}`, `g-${i}`)
    journal.clear()
    expect(storage.entries()).toEqual({ 'relist-theme': 'dark' })
  })

  it('lets storage errors reach the engine', () => {
    const storage = new MemoryStorage()
    storage.failWrites = true
    expect(() => new LocalStorageJournal(storage).set(key, 'g-1')).toThrow('Quota exceeded')
  })

  it('detects unavailable storage', () => {
    const blocked = new MemoryStorage()
    blocked.failWrites = true
    expect(LocalStorageJournal.isAvailable(new MemoryStorage())).toBe(true)
    expect(LocalStorageJournal.isAvailable(blocked)).toBe(false)
    expect(LocalStorageJournal.isAvailable(undefined)).toBe(false)
  })
})
