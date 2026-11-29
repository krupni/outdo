import type { SourceTask } from '../models'
import { opaqueId } from './ids'
import { type ExportFile, type ExportList, type ExportOptions, fileName } from './types'

/**
 * Complete, versioned backup (spec: "JSON is a complete, versioned backup").
 * Tasks keep Microsoft's original values except ids: Graph ids embed the
 * mailbox, so they are replaced by stable hashes (no account id, e-mail or
 * token in the file).
 */
export const JSON_FORMAT = 'relist.microsoft-todo-export'
export const JSON_VERSION = 1

export function toJson(lists: readonly ExportList[], options: ExportOptions): ExportFile {
  const document = {
    format: JSON_FORMAT,
    version: JSON_VERSION,
    exportedAt: options.exportedAt,
    source: 'Microsoft To Do',
    lists: lists.map(({ list, tasks }) => ({
      id: opaqueId(list.id),
      name: list.name,
      kind: list.kind,
      shared: list.shared,
      tasks: tasks.map((task) => withOpaqueIds(list.id, task)),
    })),
  }
  return {
    name: fileName('json', options),
    mimeType: 'application/json',
    content: `${JSON.stringify(document, null, 2)}\n`,
  }
}

function withOpaqueIds(listId: string, task: SourceTask): SourceTask {
  return {
    ...task,
    id: opaqueId(listId, task.id),
    checklist: task.checklist.map((item) => ({
      ...item,
      id: opaqueId(listId, task.id, item.id),
    })),
  }
}
