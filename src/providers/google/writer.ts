import * as v from 'valibot'
import { type IsoInstant, ProviderError, type TargetListRef } from '../../core/domain'
import type { ExistingTask, TargetWriter, TaskPayload, TaskPosition } from '../../core/ports'
import { type HttpClient, path, type Query } from '../http/http-client'
import { Created, TaskList, TaskListsPage, TasksPage } from './dto'

/**
 * Writes to Google Tasks API v1 (spec: google-tasks-target). Requests go
 * through the shared HTTP client, which paces them and applies the write
 * retry rules of ADR 0011. Every response is parsed with Valibot (ADR 0004).
 */

export const GOOGLE_TASKS_BASE_URL = 'https://tasks.googleapis.com/tasks/v1'

/** About 5 writes per second, well inside Google's per-user limits (design: pacing). */
export const GOOGLE_MIN_INTERVAL_MS = 200

const PAGE_SIZE = 100
const MAX_PAGES = 10_000

/** What the writer needs from the HTTP client. */
export type TasksHttp = Pick<HttpClient, 'get' | 'post'>

/**
 * `created`: the response of a create. If it cannot be read, the create was
 * applied anyway, so it is `transient` (ADR 0011): the engine looks the item
 * up before creating it again, instead of marking it failed.
 */
function parse<S extends v.GenericSchema>(schema: S, data: unknown, what: string, created = false) {
  const result = v.safeParse(schema, data)
  if (result.success) return result.output as v.InferOutput<S>
  // Field path only: never the received values (they may be task content).
  const where = v.getDotPath(result.issues[0]) ?? 'root'
  throw new ProviderError(
    created ? 'transient' : 'permanent',
    `Unexpected Google Tasks response for ${what} at ${where}`,
    { provider: 'google' },
  )
}

/** Google stores a due date as midnight UTC of that day; time is ignored by Google. */
function toGoogleDue(date: string): string {
  return `${date}T00:00:00.000Z`
}

export class GoogleTasksWriter implements TargetWriter {
  private readonly http: TasksHttp

  constructor(http: TasksHttp) {
    this.http = http
  }

  async listTaskLists(): Promise<TargetListRef[]> {
    const lists: TargetListRef[] = []
    let pageToken: string | undefined
    for (let pages = 1; ; pages++) {
      const query: Query = { maxResults: PAGE_SIZE, pageToken }
      const page = parse(
        TaskListsPage,
        await this.http.get('/users/@me/lists', query),
        'task lists',
      )
      lists.push(...page.items.map((l) => ({ id: l.id, title: l.title })))
      pageToken = page.nextPageToken
      if (!pageToken) return lists
      this.guard(pages, 'task lists')
    }
  }

  async getDefaultList(): Promise<TargetListRef> {
    const list = parse(TaskList, await this.http.get('/users/@me/lists/@default'), 'default list')
    return { id: list.id, title: list.title }
  }

  async createTaskList(title: string): Promise<TargetListRef> {
    const list = parse(
      TaskList,
      await this.http.post('/users/@me/lists', { title }),
      'new list',
      true,
    )
    return { id: list.id, title: list.title }
  }

  async createTask(
    listId: string,
    task: TaskPayload,
    position: TaskPosition,
  ): Promise<{ id: string }> {
    const body = {
      title: task.title,
      notes: task.notes,
      status: task.status,
      ...(task.due ? { due: toGoogleDue(task.due) } : {}),
      ...(task.completedAt ? { completed: task.completedAt } : {}),
    }
    const query: Query = { parent: position.parentId, previous: position.previousId }
    const created = parse(
      Created,
      await this.http.post(path`/lists/${listId}/tasks`, body, query),
      'new task',
      true,
    )
    return { id: created.id }
  }

  async listTasksUpdatedSince(listId: string, since: IsoInstant): Promise<ExistingTask[]> {
    const tasks: ExistingTask[] = []
    let pageToken: string | undefined
    for (let pages = 1; ; pages++) {
      const query: Query = {
        updatedMin: since,
        showCompleted: true,
        showHidden: true,
        showDeleted: false,
        maxResults: PAGE_SIZE,
        pageToken,
      }
      const page = parse(
        TasksPage,
        await this.http.get(path`/lists/${listId}/tasks`, query),
        'tasks',
      )
      for (const t of page.items) {
        if (t.deleted) continue
        tasks.push({
          id: t.id,
          title: t.title,
          notes: t.notes,
          ...(t.parent ? { parentId: t.parent } : {}),
        })
      }
      pageToken = page.nextPageToken
      if (!pageToken) return tasks
      this.guard(pages, 'tasks')
    }
  }

  private guard(pages: number, what: string) {
    if (pages >= MAX_PAGES) {
      throw new ProviderError('permanent', `Too many pages of ${what}`, { provider: 'google' })
    }
  }
}
