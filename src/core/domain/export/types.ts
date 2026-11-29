import { instantToLocalDate } from '../mapping/dates'
import type { IsoInstant, SourceList, SourceTask } from '../models'

/** Export of Microsoft To Do lists to files (spec: todo-export). */

export type ExportFormat = 'json' | 'csv' | 'markdown' | 'ical' | 'todoist'

export interface ExportList {
  list: SourceList
  tasks: readonly SourceTask[]
}

export interface ExportOptions {
  /** IANA zone for human-readable dates (usually the browser's). */
  timeZone: string
  exportedAt: IsoInstant
}

/** A file whose content is text (CSV parts before zipping). */
export interface TextFile extends ExportFile {
  content: string
}

export interface ExportFile {
  name: string
  mimeType: string
  content: string | Uint8Array
}

export const EXTENSIONS: Record<ExportFormat, string> = {
  json: 'json',
  csv: 'csv',
  markdown: 'md',
  ical: 'ics',
  todoist: 'csv',
}

/** `relist-microsoft-todo-2026-03-10.csv` — date in the user's zone. */
export function fileName(
  format: ExportFormat,
  options: ExportOptions,
  prefix = 'relist-microsoft-todo',
  extension = EXTENSIONS[format],
): string {
  const date =
    instantToLocalDate(options.exportedAt, options.timeZone) ?? options.exportedAt.slice(0, 10)
  return `${prefix}-${date}.${extension}`
}
