import * as v from 'valibot'
import {
  isProviderError,
  ProviderError,
  type Recurrence,
  type RecurrencePattern,
  type RecurrenceRange,
  type SourceList,
  type SourceTask,
  type WeekIndex,
} from '../../core/domain'
import type { SourceReader, TaskCount } from '../../core/ports'
import { path, type Query, type ReadOnlyHttp } from '../http/http-client'
import {
  AttachmentName,
  ChecklistItem,
  LinkedResource,
  page,
  type RecurrenceDto,
  TaskStatusOnly,
  TodoTask,
  type TodoTaskDto,
  TodoTaskList,
  type TodoTaskListDto,
} from './dto'

/**
 * Reads Microsoft To Do through Graph v1.0 (spec: microsoft-todo-source).
 * GET requests only. Every response is parsed with Valibot (ADR 0004) and
 * converted to domain models here; Graph DTOs never leave this module.
 */

export const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0'

const PAGE_SIZE = 100
const MAX_PAGES = 10_000
/** Graph's "no value" date for unused recurrence fields. */
const EMPTY_DATE = '0001-01-01'
const WEEK_INDEXES: readonly WeekIndex[] = ['first', 'second', 'third', 'fourth', 'last']

function parse<S extends v.GenericSchema>(
  schema: S,
  data: unknown,
  what: string,
): v.InferOutput<S> {
  const result = v.safeParse(schema, data)
  if (result.success) return result.output
  // Field path only: never the received values (they may be task content).
  const where = v.getDotPath(result.issues[0]) ?? 'root'
  throw new ProviderError(
    'permanent',
    `Unexpected Microsoft Graph response for ${what} at ${where}`,
    {
      provider: 'microsoft',
    },
  )
}

function toSourceList(dto: TodoTaskListDto): SourceList {
  const kind =
    dto.wellknownListName === 'defaultList'
      ? 'default'
      : dto.wellknownListName === 'flaggedEmails'
        ? 'flaggedEmails'
        : 'regular'
  return { id: dto.id, name: dto.displayName, kind, shared: dto.isShared }
}

function toPattern(p: RecurrenceDto['pattern']): RecurrencePattern {
  const interval = Math.max(1, p.interval)
  const index = (WEEK_INDEXES as readonly string[]).includes(p.index)
    ? (p.index as WeekIndex)
    : 'first'
  switch (p.type) {
    case 'daily':
      return { type: 'daily', interval }
    case 'weekly':
      return { type: 'weekly', interval, daysOfWeek: p.daysOfWeek }
    case 'absoluteMonthly':
      return { type: 'absoluteMonthly', interval, dayOfMonth: p.dayOfMonth }
    case 'relativeMonthly':
      return { type: 'relativeMonthly', interval, daysOfWeek: p.daysOfWeek, index }
    case 'absoluteYearly':
      return { type: 'absoluteYearly', interval, month: p.month, dayOfMonth: p.dayOfMonth }
    case 'relativeYearly':
      return { type: 'relativeYearly', interval, month: p.month, daysOfWeek: p.daysOfWeek, index }
    default:
      // Still a recurring task: keep it visible so the loss is reported.
      return { type: 'unknown', interval }
  }
}

const realDate = (date: string | null | undefined) =>
  date && date !== EMPTY_DATE ? date : undefined

function toRange(r: RecurrenceDto['range']): RecurrenceRange {
  const startDate = realDate(r.startDate)
  const start = startDate ? { startDate } : {}
  const endDate = realDate(r.endDate)
  if (r.type === 'endDate' && endDate) return { type: 'endDate', ...start, endDate }
  if (r.type === 'numbered' && r.numberOfOccurrences > 0) {
    return { type: 'numbered', ...start, numberOfOccurrences: r.numberOfOccurrences }
  }
  return { type: 'noEnd', ...start }
}

function toRecurrence(dto: RecurrenceDto | null | undefined): Recurrence | undefined {
  if (!dto) return undefined
  return { pattern: toPattern(dto.pattern), range: toRange(dto.range) }
}

interface TaskDetails {
  checklist: v.InferOutput<typeof ChecklistItem>[]
  links: v.InferOutput<typeof LinkedResource>[]
  attachments: string[]
}

function toSourceTask(dto: TodoTaskDto, details: TaskDetails): SourceTask {
  const recurrence = toRecurrence(dto.recurrence)
  return {
    id: dto.id,
    title: dto.title,
    ...(dto.body?.content
      ? { body: { content: dto.body.content, contentType: dto.body.contentType } }
      : {}),
    status: dto.status,
    importance: dto.importance,
    ...(dto.dueDateTime ? { due: dto.dueDateTime } : {}),
    ...(dto.startDateTime ? { start: dto.startDateTime } : {}),
    ...(dto.completedDateTime ? { completedAt: dto.completedDateTime } : {}),
    ...(dto.isReminderOn && dto.reminderDateTime ? { reminder: dto.reminderDateTime } : {}),
    ...(recurrence ? { recurrence } : {}),
    categories: dto.categories,
    ...(dto.createdDateTime ? { createdAt: dto.createdDateTime } : {}),
    checklist: details.checklist.map((item) => ({
      id: item.id,
      text: item.displayName,
      checked: item.isChecked,
    })),
    links: details.links.flatMap((link) => {
      // Only web links; anything else (javascript:, file:) is dropped at the boundary.
      const protocol = link.webUrl ? URL.parse(link.webUrl)?.protocol : undefined
      if (!link.webUrl || (protocol !== 'https:' && protocol !== 'http:')) return []
      const name = link.displayName || link.applicationName
      return [name ? { url: link.webUrl, name } : { url: link.webUrl }]
    }),
    attachments: details.attachments,
  }
}

const isStatus = (error: unknown, status: number) =>
  isProviderError(error) && error.kind === 'permanent' && error.status === status

export class GraphReader implements SourceReader {
  private readonly http: ReadOnlyHttp

  /** Typed read-only: a write request cannot even compile here. */
  constructor(http: ReadOnlyHttp) {
    this.http = http
  }

  async readLists(): Promise<SourceList[]> {
    const lists = await this.collect(TodoTaskList, '/me/todo/lists', [{}], 'task lists')
    return lists.map(toSourceList)
  }

  /** One light request per 100 tasks: ids and statuses only. */
  async countTasks(listId: string): Promise<TaskCount> {
    const statuses = await this.collect(
      TaskStatusOnly,
      path`/me/todo/lists/${listId}/tasks`,
      [{ $top: PAGE_SIZE, $select: 'id,status' }, { $select: 'id,status' }, {}],
      'task count',
    )
    return {
      total: statuses.length,
      completed: statuses.filter((t) => t.status === 'completed').length,
    }
  }

  async readTasks(listId: string): Promise<SourceTask[]> {
    // Some accounts reject $expand (or $top) with 400 on the first page:
    // fall back step by step and read details per task instead.
    const dtos = await this.collect(
      TodoTask,
      path`/me/todo/lists/${listId}/tasks`,
      [{ $top: PAGE_SIZE, $expand: 'checklistItems,linkedResources' }, { $top: PAGE_SIZE }, {}],
      'tasks',
    )

    const tasks: SourceTask[] = []
    for (const dto of dtos) {
      try {
        tasks.push(toSourceTask(dto, await this.details(listId, dto)))
      } catch (error) {
        // Deleted while we were reading: it no longer exists, skip it.
        if (isStatus(error, 404)) continue
        throw error
      }
    }
    return tasks
  }

  private async details(listId: string, dto: TodoTaskDto) {
    const taskPath = path`/me/todo/lists/${listId}/tasks/${dto.id}`
    const checklist =
      dto.checklistItems && !dto['checklistItems@odata.nextLink']
        ? dto.checklistItems
        : await this.collect(ChecklistItem, `${taskPath}/checklistItems`, [{}], 'checklist items')
    const links =
      dto.linkedResources && !dto['linkedResources@odata.nextLink']
        ? dto.linkedResources
        : await this.collect(
            LinkedResource,
            `${taskPath}/linkedResources`,
            [{}],
            'linked resources',
          )
    // Names only: attachment content is never downloaded. $select is tried first;
    // if it is rejected, the plain listing still only returns metadata.
    const attachments = dto.hasAttachments
      ? (
          await this.collect(
            AttachmentName,
            `${taskPath}/attachments`,
            [{ $select: 'name' }, {}],
            'attachments',
          )
        ).flatMap((a) => (a.name ? [a.name] : []))
      : []
    return { checklist, links, attachments }
  }

  /**
   * Reads a whole collection, following @odata.nextLink. `queries` are tried
   * in order for the first page only, moving on when Graph answers 400.
   */
  private async collect<S extends v.GenericSchema>(
    item: S,
    pathname: string,
    queries: readonly Query[],
    what: string,
  ): Promise<v.InferOutput<S>[]> {
    const schema = page(item)
    let response: unknown
    for (const [i, query] of queries.entries()) {
      try {
        response = await this.http.get(pathname, query)
        break
      } catch (error) {
        if (i === queries.length - 1 || !isStatus(error, 400)) throw error
      }
    }
    const items: v.InferOutput<S>[] = []
    for (let pages = 1; ; pages++) {
      const parsed = parse(schema, response, what)
      items.push(...(parsed.value as v.InferOutput<S>[]))
      const next = parsed['@odata.nextLink']
      if (!next) return items
      if (pages >= MAX_PAGES) {
        throw new ProviderError('permanent', `Too many pages of ${what}`, { provider: 'microsoft' })
      }
      response = await this.http.getUrl(next)
    }
  }
}
