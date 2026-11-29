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
  done: number
  total: number
  currentList?: string
}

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
  const read: ExportList[] = []
  for (const [done, list] of request.lists.entries()) {
    onProgress({ done, total, currentList: list.name })
    try {
      const tasks = await reader.readTasks(list.id)
      read.push({
        list,
        tasks: request.includeCompleted ? tasks : tasks.filter((t) => t.status !== 'completed'),
      })
    } catch (error) {
      throw new ExportReadError(list, toItemError(error))
    }
  }
  onProgress({ done: total, total })
  return (await serializer)(read, request.options)
}
