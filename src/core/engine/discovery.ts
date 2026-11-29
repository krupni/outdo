import type { Provider, SourceList } from '../domain'
import { isProviderError } from '../domain'
import type { SourceReader } from '../ports'
import { type ItemError, toItemError } from './item-error'

/**
 * Finds what can be migrated, for the list-selection step (spec:
 * microsoft-todo-source "Read all task lists", "Lists shown after sign-in",
 * "Persistent failure"). Lists appear first; their task counts fill in with
 * a cheap count request (ids and statuses only), two lists at a time. Task
 * content is read later, and only for the lists the user selects.
 */

export type DiscoveredListState = 'loading' | 'ready' | 'failed'

export interface DiscoveredList {
  list: SourceList
  state: DiscoveredListState
  /** All tasks, including completed ones (once ready). */
  total?: number
  completed?: number
  error?: ItemError
}

export interface DiscoverySnapshot {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  lists: readonly DiscoveredList[]
  /** Reading the lists themselves failed. */
  error?: ItemError
  /** The account must sign in again before discovery can continue. */
  reauth?: Provider
}

/** Lists counted at the same time: fast, and well inside Graph's limits. */
const CONCURRENCY = 2

export class Discovery {
  private readonly reader: SourceReader
  private readonly listeners = new Set<() => void>()
  private snapshot: DiscoverySnapshot = { status: 'idle', lists: [] }
  private running: Promise<void> | undefined

  constructor(reader: SourceReader) {
    this.reader = reader
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): DiscoverySnapshot => this.snapshot

  /** Starts once; later calls return the same run. */
  start(): Promise<void> {
    this.running ??= this.run()
    return this.running
  }

  /** Counts one failed list again. */
  async retry(listId: string): Promise<void> {
    await this.running
    const entry = this.snapshot.lists.find((l) => l.list.id === listId)
    if (entry?.state !== 'failed') return
    await this.count(entry.list)
  }

  /** Starts over after the lists could not be read (or after re-authorization). */
  async restart(): Promise<void> {
    await this.running?.catch(() => undefined)
    this.running = undefined
    this.set({ status: 'idle', lists: [] })
    return this.start()
  }

  private async run(): Promise<void> {
    this.set({ status: 'loading', lists: [] })
    let lists: SourceList[]
    try {
      lists = await this.reader.readLists()
    } catch (error) {
      this.fail(error)
      return
    }
    this.set({ status: 'loading', lists: lists.map((list) => ({ list, state: 'loading' })) })

    const queue = [...lists]
    const worker = async () => {
      for (let list = queue.shift(); list; list = queue.shift()) {
        if (this.snapshot.status === 'failed') return // needs re-authorization
        await this.count(list)
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    if (this.snapshot.status !== 'failed') this.set({ ...this.snapshot, status: 'ready' })
  }

  private async count(list: SourceList): Promise<void> {
    this.update(list.id, { list, state: 'loading' })
    try {
      const { total, completed } = await this.reader.countTasks(list.id)
      this.update(list.id, { list, state: 'ready', total, completed })
    } catch (error) {
      this.update(list.id, { list, state: 'failed', error: toItemError(error) })
      if (isProviderError(error) && error.kind === 'auth') this.fail(error)
    }
  }

  private fail(error: unknown): void {
    const reauth = isProviderError(error) && error.kind === 'auth' ? error.provider : undefined
    this.set({
      ...this.snapshot,
      status: 'failed',
      error: toItemError(error),
      ...(reauth ? { reauth } : {}),
    })
  }

  private update(listId: string, entry: DiscoveredList): void {
    this.set({
      ...this.snapshot,
      lists: this.snapshot.lists.map((l) => (l.list.id === listId ? entry : l)),
    })
  }

  private set(next: DiscoverySnapshot): void {
    this.snapshot = next
    for (const listener of this.listeners) listener()
  }
}
