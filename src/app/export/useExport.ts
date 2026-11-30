import { useState } from 'react'
import type { ExportFormat, SourceList } from '@/core/domain'
import { type ExportProgress, ExportReadError, runExport } from '@/core/engine'
import type { SourceReader } from '@/core/ports'
import { saveFile } from '../download'

export type ExportState =
  | { kind: 'idle' }
  | { kind: 'running'; progress: ExportProgress }
  | { kind: 'done'; name: string }
  | { kind: 'failed'; list: string; signInRequired: boolean }

export interface ExportRequest {
  format: ExportFormat
  lists: readonly SourceList[]
  includeCompleted: boolean
}

interface Options {
  /** Injected in tests. */
  save?: typeof saveFile
  timeZone?: string
}

/**
 * Runs one export at a time and keeps its state (spec: todo-export,
 * destination-choice "Export in place"). The last request is kept so a
 * failed export can be retried as it was.
 */
export function useExport(reader: SourceReader, { save = saveFile, timeZone }: Options = {}) {
  const [state, setState] = useState<ExportState>({ kind: 'idle' })
  const [last, setLast] = useState<ExportRequest>()

  const download = async (request: ExportRequest) => {
    setLast(request)
    setState({ kind: 'running', progress: { done: 0, total: request.lists.length } })
    try {
      const file = await runExport(
        reader,
        {
          format: request.format,
          lists: request.lists,
          includeCompleted: request.includeCompleted,
          options: {
            timeZone: timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
            exportedAt: new Date().toISOString(),
          },
        },
        (progress) => setState({ kind: 'running', progress }),
      )
      save(file)
      setState({ kind: 'done', name: file.name })
    } catch (error) {
      const read = error instanceof ExportReadError ? error : undefined
      setState({
        kind: 'failed',
        list: read?.list.name ?? '',
        signInRequired: read?.error.kind === 'auth',
      })
    }
  }

  const retry = async () => {
    if (last) await download(last)
  }

  return { state, download, retry, reset: () => setState({ kind: 'idle' }) }
}
