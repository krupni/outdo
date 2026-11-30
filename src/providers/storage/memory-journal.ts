import type { JournalStore } from '../../core/ports'

/**
 * JournalStore in memory, for browsers that block localStorage. Exactly-once
 * still holds within this page; only resuming after a reload is lost.
 */
export class MemoryJournal implements JournalStore {
  private readonly entries = new Map<string, string>()

  get(key: string): string | undefined {
    return this.entries.get(key)
  }

  set(key: string, targetId: string): void {
    this.entries.set(key, targetId)
  }

  clear(): void {
    this.entries.clear()
  }
}
