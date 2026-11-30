import type { ExportFile, ExportFormat, ExportList, ExportOptions, SourceList } from '../domain'
import type { SourceReader } from '../ports'
import { type ItemError, toItemError } from './item-error'

/**
 * Reads the selected lists in full and builds the export file (spec:
 * todo-export "Complete read with progress"). Read-only: only the
 * SourceReader is used. Each format's code (and its library) is loaded on
 * demand, so the first page load stays small.
 */

export interface ExportProgress {
  /** Lists read completely so far. */
  done: number
  total: number
}

/**
 * Lists read at the same time. The Microsoft reader keeps Graph's limit of 4
 * requests in flight across all of them (ADR 0013).
 */
export const EXPORT_CONCURRENCY = 3

export class ExportReadError extends Error {
  override readonly name = 'ExportReadError'
  readonly list: SourceList
  readonly error: ItemError

  constructor(list: SourceList, error: ItemError) {
    super(`Could not read list ${list.id}`)
    this.list = list
    this.error = error
  }
}

type Serializer = (lists: readonly ExportList[], options: ExportOptions) => ExportFile

// Deep dynamic imports on purpose: each format (and its library) becomes its
// own chunk that is only loaded when that export starts.
const SERIALIZERS: Record<ExportFormat, () => Promise<Serializer>> = {
  json: async () => (await import('../domain/export/json')).toJson,
  csv: async () => (await import('../domain/export/csv')).toCsv,
  markdown: async () => (await import('../domain/export/markdown')).toMarkdown,
  ical: async () => (await import('../domain/export/ical')).toICalendar,
  todoist: async () => (await import('../domain/export/todoist')).toTodoist,
}

export interface ExportRequest {
  format: ExportFormat
  lists: readonly SourceList[]
  includeCompleted: boolean
  options: ExportOptions
}

export async function runExport(
  reader: SourceReader,
  request: ExportRequest,
  onProgress: (progress: ExportProgress) => void = () => {},
): Promise<ExportFile> {
  const serializer = SERIALIZERS[request.format]() // start loading while reading
  const total = request.lists.length
  // Results by list index, so the file keeps the user's list order.
  const read: ExportList[] = new Array(total)
  let next = 0
  let done = 0
  let failure: ExportReadError | undefined
  onProgress({ done, total })

  const worker = async () => {
    while (!failure && next < total) {
      const index = next++
      const list = request.lists[index] as SourceList
      try {
        const tasks = await reader.readTasks(list.id)
        read[index] = {
          list,
          tasks: request.includeCompleted ? tasks : tasks.filter((t) => t.status !== 'completed'),
        }
        if (!failure) onProgress({ done: ++done, total })
      } catch (error) {
        // The first failure wins; the other workers stop picking new lists.
        failure ??= new ExportReadError(list, toItemError(error))
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(EXPORT_CONCURRENCY, total) }, worker))
  if (failure) throw failure
  return (await serializer)(read, request.options)
}
