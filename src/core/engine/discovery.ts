import type { Provider, SourceList, SourceTask } from '../domain'
import { isProviderError } from '../domain'
import type { SourceReader } from '../ports'
import { type ItemError, toItemError } from './item-error'

/**
 * Reads what can be migrated, for the list-selection step (spec:
 * microsoft-todo-source "Read all task lists", "Lists shown after sign-in",
 * "Persistent failure"). Lists appear first; their task counts fill in one
 * list at a time. A list that cannot be read is marked failed and can be
 * retried or left out; the others are not affected. The tasks read here are
 * kept in memory so the migration does not read them twice.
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

export class Discovery {
  private readonly reader: SourceReader
  private readonly listeners = new Set<() => void>()
  private readonly cache = new Map<string, SourceTask[]>()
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

  /** Starts reading once; later calls return the same run. */
  start(): Promise<void> {
    this.running ??= this.run()
    return this.running
  }

  /** Reads one failed list again. */
  async retry(listId: string): Promise<void> {
    await this.running
    const entry = this.snapshot.lists.find((l) => l.list.id === listId)
    if (entry?.state !== 'failed') return
    await this.readList(entry.list)
  }

  /** Starts over after the lists could not be read (or after re-authorization). */
  async restart(): Promise<void> {
    await this.running?.catch(() => undefined)
    this.cache.clear()
    this.running = undefined
    this.set({ status: 'idle', lists: [] })
    return this.start()
  }

  /** Tasks read during discovery, if this list is ready. */
  tasks(listId: string): readonly SourceTask[] | undefined {
    return this.cache.get(listId)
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
    for (const list of lists) {
      const ok = await this.readList(list)
      if (!ok && this.snapshot.status === 'failed') return // needs re-authorization
    }
    this.set({ ...this.snapshot, status: 'ready' })
  }

  /** Returns false when the list could not be read. */
  private async readList(list: SourceList): Promise<boolean> {
    this.update(list.id, { list, state: 'loading' })
    try {
      const tasks = await this.reader.readTasks(list.id)
      this.cache.set(list.id, tasks)
      this.update(list.id, {
        list,
        state: 'ready',
        total: tasks.length,
        completed: tasks.filter((t) => t.status === 'completed').length,
      })
      return true
    } catch (error) {
      this.update(list.id, { list, state: 'failed', error: toItemError(error) })
      if (isProviderError(error) && error.kind === 'auth') this.fail(error)
      return false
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
