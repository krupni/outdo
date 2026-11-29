import type { JournalStore } from '../../core/ports'

/**
 * JournalStore on top of Web Storage (ADR 0008, ADR 0011). Every entry is
 * `relist:journal:v1:<operation key>` → `pending:<epoch ms>` or a Google id;
 * no task content is ever written. `clear()` removes only these entries.
 *
 * Storage is passed in (window.localStorage in the app), so this adapter is
 * testable and never touches globals itself. Write errors (quota, private
 * mode) propagate: the engine stops the run rather than risk duplicates.
 */

export const JOURNAL_PREFIX = 'relist:journal:v1:'

export class LocalStorageJournal implements JournalStore {
  private readonly storage: Storage

  constructor(storage: Storage) {
    this.storage = storage
  }

  /** False in browsers that block storage (some private modes). */
  static isAvailable(storage: Storage | undefined): storage is Storage {
    if (!storage) return false
    const probe = `${JOURNAL_PREFIX}probe`
    try {
      storage.setItem(probe, '1')
      storage.removeItem(probe)
      return true
    } catch {
      return false
    }
  }

  get(key: string): string | undefined {
    return this.storage.getItem(JOURNAL_PREFIX + key) ?? undefined
  }

  set(key: string, targetId: string): void {
    this.storage.setItem(JOURNAL_PREFIX + key, targetId)
  }

  clear(): void {
    const own: string[] = []
    for (let i = 0; i < this.storage.length; i++) {
      const name = this.storage.key(i)
      if (name?.startsWith(JOURNAL_PREFIX)) own.push(name)
    }
    for (const name of own) this.storage.removeItem(name)
  }
}
