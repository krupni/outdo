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
import {
  type BatchResult,
  MAX_BATCH_SIZE,
  path,
  type Query,
  type ReadOnlyHttp,
} from '../http/http-client'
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
import { Gate } from './gate'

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

/** One per-task read that the first page did not include. */
interface Piece {
  task: number
  kind: 'checklist' | 'links' | 'attachments'
  path: string
  query?: Query
}

const PIECE_SCHEMAS = {
  checklist: ChecklistItem,
  links: LinkedResource,
  attachments: AttachmentName,
} as const

const PIECE_NAMES = {
  checklist: 'checklist items',
  links: 'linked resources',
  attachments: 'attachments',
} as const

/** Graph's per-mailbox limit for concurrent requests (ADR 0013). */
const MAX_IN_FLIGHT = 4

export class GraphReader implements SourceReader {
  private readonly http: ReadOnlyHttp
  /** Shared by every read of this reader: lists, counts, pages and batches. */
  private readonly gate = new Gate(MAX_IN_FLIGHT)
  /** Turned off for the session if Graph refuses JSON batching. */
  private batching = true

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
    // fall back step by step. Expanding checklist items alone keeps most of
    // the saving when only the links expansion is refused; whatever is not
    // expanded is read per task afterwards, in JSON batches.
    const dtos = await this.collect(
      TodoTask,
      path`/me/todo/lists/${listId}/tasks`,
      [
        { $top: PAGE_SIZE, $expand: 'checklistItems,linkedResources' },
        { $top: PAGE_SIZE, $expand: 'checklistItems' },
        { $top: PAGE_SIZE },
        {},
      ],
      'tasks',
    )

    const details: TaskDetails[] = dtos.map((dto) => ({
      checklist: dto.checklistItems ?? [],
      links: dto.linkedResources ?? [],
      attachments: [],
    }))
    const pieces = dtos.flatMap((dto, task) => missingPieces(listId, dto, task))
    const deleted = await this.readPieces(pieces, details)

    // Deleted while we were reading: it no longer exists, skip it.
    return dtos.flatMap((dto, task) =>
      deleted.has(task) ? [] : [toSourceTask(dto, details[task] as TaskDetails)],
    )
  }

  /** Reads every piece into `details`; returns the tasks that no longer exist. */
  private async readPieces(pieces: Piece[], details: TaskDetails[]): Promise<Set<number>> {
    const deleted = new Set<number>()
    // Read on their own, with the client's full retry rules and error mapping.
    const singles: Piece[] = []
    let todo = pieces
    while (todo.length > 0) {
      const again: Piece[] = []
      for (let i = 0; i < todo.length; i += MAX_BATCH_SIZE) {
        const chunk = todo.slice(i, i + MAX_BATCH_SIZE)
        const results = this.batching ? await this.batch(chunk) : undefined
        if (!results) {
          singles.push(...chunk)
          continue
        }
        for (const [n, result] of results.entries()) {
          const piece = chunk[n] as Piece
          if (result.status === 404) {
            deleted.add(piece.task)
          } else if (result.status === 400 && piece.kind === 'attachments' && piece.query) {
            // $select rejected: the plain listing still only returns metadata.
            const { query: _, ...plain } = piece
            again.push(plain)
          } else if (result.status >= 200 && result.status < 300) {
            await this.store(piece, result.body, details)
          } else {
            singles.push(piece)
          }
        }
      }
      todo = again
    }
    await this.readSingles(singles, details, deleted)
    return deleted
  }

  /** One batch; undefined when Graph refuses batching (then the session stops trying). */
  private async batch(chunk: Piece[]): Promise<BatchResult[] | undefined> {
    try {
      return await this.gate.run(MAX_IN_FLIGHT, () =>
        this.http.getBatch(
          chunk.map((piece, n) => ({
            id: String(n),
            path: piece.path,
            ...(piece.query ? { query: piece.query } : {}),
          })),
        ),
      )
    } catch (error) {
      if (isStatus(error, 400) || isStatus(error, 404)) {
        this.batching = false
        return undefined
      }
      throw error
    }
  }

  /** Pieces one request each, up to the gate's limit at a time. */
  private async readSingles(pieces: Piece[], details: TaskDetails[], deleted: Set<number>) {
    const queue = [...pieces]
    let failed = false
    const worker = async () => {
      for (let piece = queue.shift(); piece && !failed; piece = queue.shift()) {
        if (deleted.has(piece.task)) continue
        const queries: Query[] =
          piece.kind === 'attachments' && piece.query ? [piece.query, {}] : [piece.query ?? {}]
        try {
          const items = await this.collect(
            PIECE_SCHEMAS[piece.kind],
            piece.path,
            queries,
            PIECE_NAMES[piece.kind],
          )
          assign(piece, items, details)
        } catch (error) {
          if (isStatus(error, 404)) {
            deleted.add(piece.task)
          } else {
            // Stop the other workers: no more requests, free the gate for other lists.
            failed = true
            throw error
          }
        }
      }
    }
    await Promise.all(Array.from({ length: MAX_IN_FLIGHT }, worker))
  }

  /** Parses a batched page and follows its nextLink, if any. */
  private async store(piece: Piece, body: unknown, details: TaskDetails[]) {
    const items = await this.pages(PIECE_SCHEMAS[piece.kind], body, PIECE_NAMES[piece.kind])
    assign(piece, items, details)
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
    let response: unknown
    for (const [i, query] of queries.entries()) {
      try {
        response = await this.gate.run(1, () => this.http.get(pathname, query))
        break
      } catch (error) {
        if (i === queries.length - 1 || !isStatus(error, 400)) throw error
      }
    }
    return this.pages(item, response, what)
  }

  /** Parses a first page and reads the rest of the collection. */
  private async pages<S extends v.GenericSchema>(
    item: S,
    first: unknown,
    what: string,
  ): Promise<v.InferOutput<S>[]> {
    const schema = page(item)
    let response = first
    const items: v.InferOutput<S>[] = []
    for (let pages = 1; ; pages++) {
      const parsed = parse(schema, response, what)
      items.push(...(parsed.value as v.InferOutput<S>[]))
      const next = parsed['@odata.nextLink']
      if (!next) return items
      if (pages >= MAX_PAGES) {
        throw new ProviderError('permanent', `Too many pages of ${what}`, { provider: 'microsoft' })
      }
      response = await this.gate.run(1, () => this.http.getUrl(next))
    }
  }
}

/** What the first page left out for this task (a cut-off expansion is read again in full). */
function missingPieces(listId: string, dto: TodoTaskDto, task: number): Piece[] {
  const taskPath = path`/me/todo/lists/${listId}/tasks/${dto.id}`
  const pieces: Piece[] = []
  if (!dto.checklistItems || dto['checklistItems@odata.nextLink']) {
    pieces.push({ task, kind: 'checklist', path: `${taskPath}/checklistItems` })
  }
  if (!dto.linkedResources || dto['linkedResources@odata.nextLink']) {
    pieces.push({ task, kind: 'links', path: `${taskPath}/linkedResources` })
  }
  // Names only: attachment content is never downloaded.
  if (dto.hasAttachments) {
    pieces.push({
      task,
      kind: 'attachments',
      path: `${taskPath}/attachments`,
      query: { $select: 'name' },
    })
  }
  return pieces
}

function assign(piece: Piece, items: unknown[], details: TaskDetails[]) {
  const target = details[piece.task] as TaskDetails
  if (piece.kind === 'checklist') target.checklist = items as TaskDetails['checklist']
  else if (piece.kind === 'links') target.links = items as TaskDetails['links']
  else {
    target.attachments = (items as v.InferOutput<typeof AttachmentName>[]).flatMap((a) =>
      a.name ? [a.name] : [],
    )
  }
}
