import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'
import type { JournalStore } from '../ports'

/**
 * Exactly-once bookkeeping (ADR 0008, ADR 0011). Each create operation has a
 * stable key derived from the accounts and source ids. Before a create the
 * key is marked `pending:<epoch ms>`; after success it holds the Google id.
 * Only these opaque strings are stored — never titles, notes or other content.
 */

/**
 * Stable, opaque key for one create operation: SHA-256 (@noble/hashes,
 * audited, ADR 0012) of the parts, truncated to 128 bits. Same parts → same
 * key; ids cannot be read back from it.
 */
export function operationKey(parts: readonly string[]): string {
  const digest = sha256(utf8ToBytes(parts.join('\u0000')))
  return `op2-${bytesToHex(digest).slice(0, 32)}`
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
