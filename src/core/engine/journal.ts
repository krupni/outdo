import type { JournalStore } from '../ports'

/**
 * Exactly-once bookkeeping (ADR 0008, ADR 0011). Each create operation has a
 * stable key derived from the accounts and source ids. Before a create the
 * key is marked `pending:<epoch ms>`; after success it holds the Google id.
 * Only these opaque strings are stored — never titles, notes or other content.
 */

/** cyrb53: small, fast, well-distributed 53-bit string hash (public domain). */
function cyrb53(input: string, seed: number): number {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

const hex = (n: number) => n.toString(16).padStart(14, '0')

/** Stable, opaque key for one create operation. Same parts → same key. */
export function operationKey(parts: readonly string[]): string {
  const input = parts.join('\u0000')
  return `op1-${hex(cyrb53(input, 1))}${hex(cyrb53(input, 2))}`
}

export interface MigrationAccounts {
  /** Opaque Microsoft account id. */
  source: string
  /** Opaque Google account id. */
  target: string
}

export const keys = {
  list: (a: MigrationAccounts, listId: string) =>
    operationKey([a.source, a.target, 'list', listId]),
  task: (a: MigrationAccounts, listId: string, taskId: string) =>
    operationKey([a.source, a.target, 'task', listId, taskId]),
  subtask: (a: MigrationAccounts, listId: string, taskId: string, itemId: string) =>
    operationKey([a.source, a.target, 'subtask', listId, taskId, itemId]),
}

export type JournalEntry =
  | { state: 'created'; id: string }
  /** A create was started at `since` and its outcome is unknown. */
  | { state: 'pending'; since: number }

/** Google ids are URL-safe tokens; anything else in storage is ignored. */
const TARGET_ID = /^[A-Za-z0-9_-]{1,256}$/
const PENDING = /^pending:(\d{1,15})$/

export class Journal {
  private readonly store: JournalStore

  constructor(store: JournalStore) {
    this.store = store
  }

  /** What is known about this operation; tampered or unknown values count as nothing. */
  lookup(key: string): JournalEntry | undefined {
    const value = this.store.get(key)
    if (!value) return undefined
    const pending = PENDING.exec(value)
    if (pending) return { state: 'pending', since: Number(pending[1]) }
    return TARGET_ID.test(value) ? { state: 'created', id: value } : undefined
  }

  markPending(key: string, since: number): void {
    this.store.set(key, `pending:${Math.floor(since)}`)
  }

  record(key: string, targetId: string): void {
    if (!TARGET_ID.test(targetId)) throw new Error('Unexpected Google id format')
    this.store.set(key, targetId)
  }

  /** "Forget previous migrations" (spec: migration-run). */
  clear(): void {
    this.store.clear()
  }
}
