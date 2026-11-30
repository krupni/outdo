/**
 * Ports: the only way the engine talks to the outside world (ADR 0003).
 * Adapters in src/providers implement them; tests use in-memory fakes from
 * src/core/testing/fakes.ts. All failures are thrown as ProviderError.
 */
import type {
  IsoDate,
  IsoInstant,
  Provider,
  SourceList,
  SourceTask,
  TargetListRef,
  TargetTaskStatus,
} from './domain'

export interface TaskCount {
  total: number
  completed: number
}

/** Reads Microsoft To Do. Read-only by contract (spec: microsoft-todo-source). */
export interface SourceReader {
  readLists(): Promise<SourceList[]>
  /** Cheap count for the selection step: ids and statuses only, no task content. */
  countTasks(listId: string): Promise<TaskCount>
  /** Every task of the list, all pages, including completed ones. */
  readTasks(listId: string): Promise<SourceTask[]>
}

/** What is sent to Google Tasks for one task or subtask. */
export interface TaskPayload {
  title: string
  notes: string
  status: TargetTaskStatus
  due?: IsoDate
  completedAt?: IsoInstant
}

export interface TaskPosition {
  /** Google id of the parent task, for subtasks. */
  parentId?: string
  /** Google id of the sibling to insert after; omitted for the first one. */
  previousId?: string
}

/** A task that already exists in Google Tasks (for duplicate checks). */
export interface ExistingTask {
  id: string
  title: string
  notes: string
  parentId?: string
}

/**
 * Writes to Google Tasks (spec: google-tasks-target).
 *
 * Retry contract for the create methods (ADR 0011): adapters retry only
 * failures that certainly were not applied (429, 403 rateLimitExceeded) and
 * throw `throttled` when they give up. A failure that may have been applied
 * (network error, timeout, 5xx) is thrown at once as `transient`, never
 * retried blindly: the engine first looks for the item, then retries.
 */
export interface TargetWriter {
  listTaskLists(): Promise<TargetListRef[]>
  /** The list Google shows as "My Tasks". */
  getDefaultList(): Promise<TargetListRef>
  createTaskList(title: string): Promise<TargetListRef>
  createTask(listId: string, task: TaskPayload, position: TaskPosition): Promise<{ id: string }>
  /**
   * Tasks in the list updated at or after `since` (server time), all pages,
   * including completed and hidden ones, excluding deleted ones. Used to find
   * an item whose create response was lost.
   */
  listTasksUpdatedSince(listId: string, since: IsoInstant): Promise<ExistingTask[]>
}

/**
 * Remembers what was already created, across reloads (ADR 0008).
 * Stores opaque operation keys and Google ids only — never task content.
 */
export interface JournalStore {
  get(key: string): string | undefined
  set(key: string, targetId: string): void
  clear(): void
}

export interface Account {
  /** Stable, opaque account id (used in operation keys). */
  id: string
  /** Shown in the UI only. */
  label: string
}

/**
 * Sign-in for one provider. Tokens never leave the adapter: the access token
 * is handed only to that provider's HTTP client in src/providers, never
 * through this port.
 */
export interface AuthProvider {
  readonly provider: Provider
  /**
   * Interactive sign-in (popup); also the reconnect path when the engine is
   * in needsReauth. Throws ProviderError('auth') if the user cancels.
   */
  signIn(): Promise<Account>
  /** Forgets the session; for Google this also revokes the token (spec: Disconnect). */
  signOut(): Promise<void>
  currentAccount(): Account | undefined
  /**
   * Optional warm-up before `signIn`, e.g. loading the provider's sign-in
   * script. Called when the user opens that provider's step, never on first
   * page load (spec: client-only-runtime "First load network activity"), so
   * the popup can open right on the click.
   */
  prepare?(): Promise<void>
}

export interface Clock {
  /** Milliseconds since the epoch. */
  now(): number
}
