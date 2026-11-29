import { isProviderError, type ListMapping, type Provider, type ProviderErrorKind } from '../domain'
import type {
  Clock,
  ExistingTask,
  JournalStore,
  SourceReader,
  TargetWriter,
  TaskPayload,
} from '../ports'
import { Journal, type MigrationAccounts } from './journal'
import { type MigrationPlan, type PlannedList, type PlanOptions, plan } from './plan'
import { canTransition, type EngineEvent, type EngineStatus, transition } from './state-machine'

/**
 * One migration run: reads the selected lists, builds the plan, and executes
 * it through the ports (spec: migration-run).
 *
 * - Exactly-once (ADR 0008, 0011): a key is marked pending before each create
 *   and holds the Google id after it. A pending key, or a create that may have
 *   been applied, is resolved by looking the item up before creating again.
 * - Lifecycle (ADR 0005): status changes only through the state machine. A
 *   run counter makes sure only the latest run loop can act.
 * - Errors (ADR 0007, 0011): `auth` → needsReauth; a final `throttled`
 *   (quota) or repeated `transient` (offline) pauses the run; anything else
 *   fails the item and the run continues.
 *
 * Snapshots and results hold task titles for display. They live in memory
 * only and must never be logged or persisted.
 */

export interface SessionDeps {
  reader: SourceReader
  writer: TargetWriter
  journal: JournalStore
  clock: Clock
  accounts: MigrationAccounts
}

export type ItemKind = 'list' | 'task' | 'subtask'

export type SkipReason = 'alreadyMigrated' | 'parentFailed' | 'listFailed'

/** Structured on purpose: no provider message text (it may quote content). */
export interface ItemError {
  kind: ProviderErrorKind | 'unexpected'
  provider?: Provider
  status?: number
}

export interface ItemResult {
  key: string
  kind: ItemKind
  /** For display only; in memory, never logged or persisted. */
  title: string
  listName: string
  outcome: 'created' | 'skipped' | 'failed'
  reason?: SkipReason
  /** Created although its response was lost; found again by content. */
  recovered?: boolean
  error?: ItemError
}

export type SessionError =
  | { reason: 'readFailed'; listId: string; error: ItemError }
  | { reason: 'invalidOptions' }
  /** Browser storage refused the journal write: continuing could duplicate. */
  | { reason: 'journalUnavailable' }
  | { reason: 'unexpected' }

/** Why a running migration paused by itself. */
export type StopReason = 'rateLimited' | 'offline'

export interface Progress {
  /** Items the run will create: new lists, tasks and subtasks. */
  total: number
  created: number
  skipped: number
  failed: number
  currentList?: string
}

export interface SessionSnapshot {
  status: EngineStatus
  plan?: MigrationPlan
  progress: Progress
  results: readonly ItemResult[]
  error?: SessionError
  /** Which account must be reconnected. */
  reauth?: Provider
  stopReason?: StopReason
  /** A run loop is still finishing an in-flight request (e.g. right after pause or cancel). */
  busy: boolean
}

/** Attempts per item for failures that may have been applied (ADR 0011). */
const MAX_AMBIGUOUS_ATTEMPTS = 3
/** Allowance for browser vs. Google clock skew in the lost-response lookup. */
const LOOKUP_MARGIN_MS = 5 * 60 * 1000

class StopRun extends Error {
  readonly stop:
    | { kind: 'auth'; provider: Provider }
    | { kind: 'pause'; reason: StopReason }
    | { kind: 'fail'; error: SessionError }
  constructor(stop: StopRun['stop']) {
    super(stop.kind)
    this.stop = stop
  }
}

function toItemError(error: unknown): ItemError {
  if (!isProviderError(error)) return { kind: 'unexpected' }
  return {
    kind: error.kind,
    provider: error.provider,
    ...(error.status !== undefined ? { status: error.status } : {}),
  }
}

/** Google may normalize whitespace; compare content loosely (in memory only). */
const fingerprint = (text: string) =>
  text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()

const STOPPABLE: readonly EngineStatus[] = ['idle', 'ready', 'done', 'cancelled', 'failed']

interface Item {
  key: string
  kind: ItemKind
  title: string
  listName: string
  create: () => Promise<{ id: string }>
  /** Finds the item if an earlier attempt was applied; tasks and subtasks only. */
  recover?: (since: number) => Promise<string | undefined>
}

export class MigrationSession {
  private readonly deps: SessionDeps
  private readonly journal: Journal
  private readonly listeners = new Set<() => void>()
  private readonly results = new Map<string, ItemResult>()
  private readonly counts = { created: 0, skipped: 0, failed: 0 }
  /** Google ids of items created or found in this session, by operation key. */
  private readonly ids = new Map<string, string>()
  private status: EngineStatus = 'idle'
  private currentPlan: MigrationPlan | undefined
  private error: SessionError | undefined
  private reauth: Provider | undefined
  private stopReason: StopReason | undefined
  private currentList: string | undefined
  private runId = 0
  private busy = false
  private loop: Promise<void> = Promise.resolve()
  private snapshot: SessionSnapshot

  constructor(deps: SessionDeps) {
    this.deps = deps
    this.journal = new Journal(deps.journal)
    this.snapshot = this.buildSnapshot()
  }

  // ------------------------------------------------------------ store API

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): SessionSnapshot => this.snapshot

  // ------------------------------------------------------------ commands

  /** Reads the selected lists and builds the plan. Nothing is written. */
  async load(selection: readonly ListMapping[], options: PlanOptions): Promise<void> {
    await this.loop
    this.apply('load')
    this.clearRun()
    this.emit()
    const lists = []
    for (const mapping of selection) {
      try {
        lists.push({ mapping, tasks: await this.deps.reader.readTasks(mapping.source.id) })
      } catch (error) {
        this.error = { reason: 'readFailed', listId: mapping.source.id, error: toItemError(error) }
        if (isProviderError(error) && error.kind === 'auth') this.reauth = error.provider
        this.apply('loadFailed')
        return
      }
    }
    try {
      this.currentPlan = plan({ accounts: this.deps.accounts, lists, options })
    } catch {
      this.error = { reason: 'invalidOptions' }
      this.apply('loadFailed')
      return
    }
    this.apply('loaded')
  }

  /** Starts writing. Only possible from the review step (status ready). */
  async start(): Promise<void> {
    await this.loop
    this.apply('start')
    return this.runLoop()
  }

  /** Stops after the in-flight item; the promise settles once it has. */
  pause(): Promise<void> {
    if (canTransition(this.status, 'pause')) this.apply('pause')
    return this.loop
  }

  /** Continues after pause or reconnecting; a no-op in any other state. */
  async resume(): Promise<void> {
    await this.loop
    if (!canTransition(this.status, 'resume')) return
    this.reauth = undefined
    this.stopReason = undefined
    this.apply('resume')
    return this.runLoop()
  }

  /** Stops after the in-flight item; what was created stays. */
  cancel(): Promise<void> {
    if (canTransition(this.status, 'cancel')) this.apply('cancel')
    return this.loop
  }

  async retryFailed(): Promise<void> {
    await this.loop
    this.apply('retryFailed')
    for (const [key, result] of this.results) {
      if (
        result.outcome === 'failed' ||
        result.reason === 'parentFailed' ||
        result.reason === 'listFailed'
      ) {
        this.removeResult(key)
      }
    }
    return this.runLoop()
  }

  async reset(): Promise<void> {
    await this.loop
    this.apply('reset')
    this.currentPlan = undefined
    this.clearRun()
    this.emit()
  }

  /** "Forget previous migrations": the next run copies everything again. */
  async forgetPreviousMigrations(): Promise<void> {
    await this.loop
    if (!STOPPABLE.includes(this.status)) {
      throw new Error(`Cannot forget migrations while ${this.status}`)
    }
    this.journal.clear()
  }

  // ------------------------------------------------------------ run loop

  private runLoop(): Promise<void> {
    const run = ++this.runId
    this.busy = true
    this.emit()
    this.loop = this.execute(run)
      .catch((error: unknown) => this.handleStop(run, error))
      .finally(() => {
        if (run === this.runId) {
          this.busy = false
          this.emit()
        }
      })
    return this.loop
  }

  private handleStop(run: number, error: unknown): void {
    if (run !== this.runId) return
    const stop = error instanceof StopRun ? error.stop : undefined
    if (stop?.kind === 'auth') this.reauth = stop.provider
    if (stop?.kind === 'pause') this.stopReason = stop.reason
    if (this.status !== 'running') {
      // Paused or cancelled meanwhile: keep that state, remember why.
      if (stop?.kind === 'fail') this.error = stop.error
      this.emit()
      return
    }
    if (stop?.kind === 'auth') this.apply('authRequired')
    else if (stop?.kind === 'pause') this.apply('pause')
    else {
      this.error = stop?.kind === 'fail' ? stop.error : { reason: 'unexpected' }
      this.apply('fail')
    }
  }

  private async execute(run: number): Promise<void> {
    const migration = this.currentPlan
    if (!migration) throw new StopRun({ kind: 'fail', error: { reason: 'unexpected' } })
    const stopped = () => this.status !== 'running' || run !== this.runId

    for (const list of migration.lists) {
      if (stopped()) return
      this.currentList = list.sourceName
      this.emit()
      const listId = await this.ensureList(list)
      if (stopped()) return
      if (!listId) {
        this.skipRemaining(list, 'listFailed')
        continue
      }
      let previousId: string | undefined
      for (const task of list.tasks) {
        if (stopped()) return
        const taskId = await this.ensureItem({
          key: task.key,
          kind: 'task',
          title: task.payload.title,
          listName: list.sourceName,
          create: () =>
            this.deps.writer.createTask(listId, task.payload, position(undefined, previousId)),
          recover: (since) => this.findLost(listId, task.payload, undefined, since),
        })
        if (!taskId) {
          for (const sub of task.subtasks) {
            this.skip(sub.key, 'subtask', sub.payload.title, list.sourceName, 'parentFailed')
          }
          continue
        }
        previousId = taskId
        let previousSubId: string | undefined
        for (const sub of task.subtasks) {
          if (stopped()) return
          const subId = await this.ensureItem({
            key: sub.key,
            kind: 'subtask',
            title: sub.payload.title,
            listName: list.sourceName,
            create: () =>
              this.deps.writer.createTask(listId, sub.payload, position(taskId, previousSubId)),
            recover: (since) => this.findLost(listId, sub.payload, taskId, since),
          })
          if (subId) previousSubId = subId
        }
      }
    }
    if (!stopped()) {
      this.currentList = undefined
      this.apply('finish')
    }
  }

  private async ensureList(list: PlannedList): Promise<string | undefined> {
    const target = list.target
    if (target.kind === 'existing') return target.id
    if (target.kind === 'googleDefault') {
      try {
        return (await this.deps.writer.getDefaultList()).id
      } catch (error) {
        this.raiseStop(error)
        this.setResult({
          key: list.key,
          kind: 'list',
          title: list.sourceName,
          listName: list.sourceName,
          outcome: 'failed',
          error: toItemError(error),
        })
        return undefined
      }
    }
    return this.ensureItem({
      key: list.key,
      kind: 'list',
      title: target.title,
      listName: list.sourceName,
      create: () => this.deps.writer.createTaskList(target.title),
    })
  }

  /** Creates one item exactly once (see the class comment). */
  private async ensureItem(item: Item): Promise<string | undefined> {
    const known = this.ids.get(item.key)
    if (known) return known
    // Failed earlier in this session: only "Retry failed" tries again.
    if (this.results.get(item.key)?.outcome === 'failed') return undefined

    const entry = this.journal.lookup(item.key)
    if (entry?.state === 'created') {
      this.ids.set(item.key, entry.id)
      this.setResult({ ...this.describe(item), outcome: 'skipped', reason: 'alreadyMigrated' })
      return entry.id
    }

    // An earlier attempt (this session or before a reload) may have been applied.
    let since = entry?.state === 'pending' ? entry.since : undefined
    for (let attempt = 1; ; attempt++) {
      if (since !== undefined && item.recover) {
        const found = await item.recover(since)
        if (found) return this.markCreated(item, found, true)
      }
      since ??= this.deps.clock.now()
      this.writeJournal(() => this.journal.markPending(item.key, since ?? this.deps.clock.now()))
      try {
        const { id } = await item.create()
        return this.markCreated(item, id, false)
      } catch (error) {
        this.raiseStop(error)
        const ambiguous = isProviderError(error) && error.kind === 'transient'
        if (ambiguous && item.recover && attempt < MAX_AMBIGUOUS_ATTEMPTS) continue
        if (ambiguous) throw new StopRun({ kind: 'pause', reason: 'offline' })
        this.setResult({ ...this.describe(item), outcome: 'failed', error: toItemError(error) })
        return undefined
      }
    }
  }

  /** Errors that stop the whole run rather than one item. */
  private raiseStop(error: unknown): void {
    if (!isProviderError(error)) return
    if (error.kind === 'auth') throw new StopRun({ kind: 'auth', provider: error.provider })
    // The adapter already waited and retried: the quota is used up for now.
    if (error.kind === 'throttled') throw new StopRun({ kind: 'pause', reason: 'rateLimited' })
  }

  private markCreated(item: Item, id: string, recovered: boolean): string {
    // Remember in memory first, so a failing journal can never cause a duplicate.
    this.ids.set(item.key, id)
    this.setResult({
      ...this.describe(item),
      outcome: 'created',
      ...(recovered ? { recovered } : {}),
    })
    this.writeJournal(() => this.journal.record(item.key, id))
    return id
  }

  private writeJournal(write: () => void): void {
    try {
      write()
    } catch {
      throw new StopRun({ kind: 'fail', error: { reason: 'journalUnavailable' } })
    }
  }

  /**
   * Lost-response check: a task created since `since` (minus a clock-skew
   * margin) with the same title, notes and parent that no other operation
   * claimed. The fingerprint is compared in memory and never stored.
   */
  private async findLost(
    listId: string,
    payload: TaskPayload,
    parentId: string | undefined,
    since: number,
  ): Promise<string | undefined> {
    let candidates: ExistingTask[]
    try {
      const from = new Date(since - LOOKUP_MARGIN_MS).toISOString()
      candidates = await this.deps.writer.listTasksUpdatedSince(listId, from)
    } catch (error) {
      this.raiseStop(error)
      // Lookup failed: do not create blindly, the item may exist.
      throw new StopRun({ kind: 'pause', reason: 'offline' })
    }
    const claimed = new Set(this.ids.values())
    const title = fingerprint(payload.title)
    const notes = fingerprint(payload.notes)
    return candidates.find(
      (task) =>
        !claimed.has(task.id) &&
        task.parentId === parentId &&
        fingerprint(task.title) === title &&
        fingerprint(task.notes) === notes,
    )?.id
  }

  // ------------------------------------------------------------ results

  private describe(item: Item) {
    return { key: item.key, kind: item.kind, title: item.title, listName: item.listName }
  }

  private skip(key: string, kind: ItemKind, title: string, listName: string, reason: SkipReason) {
    if (this.results.has(key) || this.ids.has(key)) return
    this.setResult({ key, kind, title, listName, outcome: 'skipped', reason })
  }

  private skipRemaining(list: PlannedList, reason: SkipReason): void {
    for (const task of list.tasks) {
      this.skip(task.key, 'task', task.payload.title, list.sourceName, reason)
      for (const sub of task.subtasks) {
        this.skip(sub.key, 'subtask', sub.payload.title, list.sourceName, reason)
      }
    }
  }

  private setResult(result: ItemResult): void {
    const previous = this.results.get(result.key)
    if (previous) this.counts[previous.outcome] -= 1
    this.counts[result.outcome] += 1
    this.results.set(result.key, result)
    this.emit()
  }

  private removeResult(key: string): void {
    const previous = this.results.get(key)
    if (!previous) return
    this.counts[previous.outcome] -= 1
    this.results.delete(key)
  }

  private clearRun(): void {
    this.results.clear()
    this.ids.clear()
    this.counts.created = 0
    this.counts.skipped = 0
    this.counts.failed = 0
    this.error = undefined
    this.reauth = undefined
    this.stopReason = undefined
    this.currentList = undefined
  }

  // ------------------------------------------------------------ state

  private apply(event: EngineEvent): void {
    this.status = transition(this.status, event)
    this.emit()
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot()
    for (const listener of this.listeners) listener()
  }

  private buildSnapshot(): SessionSnapshot {
    const totals = this.currentPlan?.totals
    return {
      status: this.status,
      ...(this.currentPlan ? { plan: this.currentPlan } : {}),
      progress: {
        total: totals ? totals.newLists + totals.tasks + totals.subtasks : 0,
        ...this.counts,
        ...(this.currentList ? { currentList: this.currentList } : {}),
      },
      results: [...this.results.values()],
      ...(this.error ? { error: this.error } : {}),
      ...(this.reauth ? { reauth: this.reauth } : {}),
      ...(this.stopReason ? { stopReason: this.stopReason } : {}),
      busy: this.busy,
    }
  }
}

function position(parentId: string | undefined, previousId: string | undefined) {
  return { ...(parentId ? { parentId } : {}), ...(previousId ? { previousId } : {}) }
}
