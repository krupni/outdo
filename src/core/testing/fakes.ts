/**
 * In-memory fakes of every port, for engine and UI tests. They behave like the
 * real services where it matters to the engine (Google inserts new tasks at
 * the top unless `previous` is given) and let tests inject failures.
 */
import type { SourceList, SourceTask, TargetListRef } from '../domain'
import type {
  Clock,
  ExistingTask,
  JournalStore,
  SourceReader,
  TargetWriter,
  TaskCount,
  TaskPayload,
  TaskPosition,
} from '../ports'

export class FakeSourceReader implements SourceReader {
  readonly readCalls: string[] = []
  private readonly lists: SourceList[]
  private readonly tasks: Record<string, SourceTask[]>

  constructor(lists: SourceList[], tasks: Record<string, SourceTask[]>) {
    this.lists = lists
    this.tasks = tasks
  }

  async readLists(): Promise<SourceList[]> {
    return structuredClone(this.lists)
  }

  readonly countCalls: string[] = []

  async countTasks(listId: string): Promise<TaskCount> {
    this.countCalls.push(listId)
    const tasks = this.tasks[listId] ?? []
    return { total: tasks.length, completed: tasks.filter((t) => t.status === 'completed').length }
  }

  async readTasks(listId: string): Promise<SourceTask[]> {
    this.readCalls.push(listId)
    return structuredClone(this.tasks[listId] ?? [])
  }
}

interface StoredTask extends ExistingTask {
  payload: TaskPayload
  updatedAt: number
}

export type WriterCall =
  | { method: 'createTaskList'; title: string }
  | { method: 'createTask'; listId: string; task: TaskPayload; position: TaskPosition }

/**
 * Return an Error to make the call fail. With `afterWrite: true` the write
 * happens first and only the response is lost (network drop).
 */
export type FailureInjector = (
  call: WriterCall,
  callIndex: number,
) => { error: Error; afterWrite?: boolean } | undefined

export interface Gate {
  when: 'before' | 'after'
  until: Promise<void>
}

/** A promise you can settle from outside, for gates. */
export function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => {}
  const promise = new Promise<void>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

/** Never settles: a request still in flight when the tab is closed. */
export const forever = new Promise<void>(() => {})

export class FakeTargetWriter implements TargetWriter {
  readonly calls: WriterCall[] = []
  private readonly lists: TargetListRef[]
  private readonly tasks = new Map<string, StoredTask[]>()
  private nextId = 1
  failure: FailureInjector | undefined
  /** Holds a call until `until` settles: before the write (slow network) or after it (lost response, closed tab). */
  gate: ((call: WriterCall, index: number) => Gate | undefined) | undefined

  private readonly clock: Clock

  constructor(
    existingLists: TargetListRef[] = [{ id: 'g-default', title: 'My Tasks' }],
    clock: Clock = new FakeClock(),
  ) {
    this.clock = clock
    this.lists = structuredClone(existingLists)
    for (const list of this.lists) this.tasks.set(list.id, [])
  }

  async listTaskLists(): Promise<TargetListRef[]> {
    return structuredClone(this.lists)
  }

  async getDefaultList(): Promise<TargetListRef> {
    const list = this.lists[0]
    if (!list) throw new Error('FakeTargetWriter: no default list')
    return { ...list }
  }

  async createTaskList(title: string): Promise<TargetListRef> {
    return this.write({ method: 'createTaskList', title }, () => {
      const list = { id: `g-list-${this.nextId++}`, title }
      this.lists.push(list)
      this.tasks.set(list.id, [])
      return { ...list }
    })
  }

  async createTask(
    listId: string,
    task: TaskPayload,
    position: TaskPosition,
  ): Promise<{ id: string }> {
    return this.write({ method: 'createTask', listId, task, position }, () => {
      const tasks = this.tasks.get(listId)
      if (!tasks) throw new Error(`FakeTargetWriter: unknown list ${listId}`)
      const stored: StoredTask = {
        id: `g-task-${this.nextId++}`,
        title: task.title,
        notes: task.notes,
        ...(position.parentId ? { parentId: position.parentId } : {}),
        payload: structuredClone(task),
        updatedAt: this.clock.now(),
      }
      // Like Google: after `previous`, otherwise first among its siblings.
      const anchor = position.previousId ?? position.parentId
      const index = anchor ? tasks.findIndex((t) => t.id === anchor) + 1 : 0
      tasks.splice(index, 0, stored)
      return { id: stored.id }
    })
  }

  async listTasksUpdatedSince(listId: string, since: string): Promise<ExistingTask[]> {
    const sinceMs = Date.parse(since)
    return (this.tasks.get(listId) ?? [])
      .filter((t) => t.updatedAt >= sinceMs)
      .map(({ id, title, notes, parentId }) => ({
        id,
        title,
        notes,
        ...(parentId ? { parentId } : {}),
      }))
  }

  /** Titles in display order; subtasks are indented by two spaces. */
  titles(listId: string): string[] {
    const tasks = this.tasks.get(listId) ?? []
    const top = tasks.filter((t) => !t.parentId)
    return top.flatMap((parent) => [
      parent.title,
      ...tasks.filter((t) => t.parentId === parent.id).map((t) => `  ${t.title}`),
    ])
  }

  task(listId: string, title: string): StoredTask | undefined {
    return this.tasks.get(listId)?.find((t) => t.title === title)
  }

  get createdTaskCount(): number {
    return [...this.tasks.values()].reduce((sum, tasks) => sum + tasks.length, 0)
  }

  listByTitle(title: string): TargetListRef | undefined {
    return this.lists.find((l) => l.title === title)
  }

  private async write<T>(call: WriterCall, perform: () => T): Promise<T> {
    const index = this.calls.push(structuredClone(call)) - 1
    const gate = this.gate?.(call, index)
    if (gate?.when === 'before') await gate.until
    const injected = this.failure?.(call, index)
    if (injected && !injected.afterWrite) throw injected.error
    const result = perform()
    if (gate?.when === 'after') await gate.until
    if (injected) throw injected.error
    return result
  }
}

/** Records every write so tests can check what is persisted. */
export class MemoryJournalStore implements JournalStore {
  readonly entries = new Map<string, string>()
  /** Append-only log of every `set`, kept across `clear()` on purpose. */
  readonly writes: Array<[string, string]> = []

  get(key: string): string | undefined {
    return this.entries.get(key)
  }

  set(key: string, targetId: string): void {
    this.writes.push([key, targetId])
    this.entries.set(key, targetId)
  }

  clear(): void {
    this.entries.clear()
  }
}

/** JournalStore in a Map; exposes the entries for assertions. */
export class FakeJournal implements JournalStore {
  readonly entries = new Map<string, string>()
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

export class FakeClock implements Clock {
  private ms: number
  constructor(ms = Date.parse('2026-03-01T10:00:00Z')) {
    this.ms = ms
  }
  now(): number {
    return this.ms
  }
  advance(ms: number): void {
    this.ms += ms
  }
}
