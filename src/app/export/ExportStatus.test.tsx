import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import {
  type ExportFile,
  type ExportFormat,
  ProviderError,
  type SourceList,
  type SourceTask,
} from '@/core/domain'
import type { SourceReader } from '@/core/ports'
import { deferred, FakeSourceReader } from '@/core/testing/fakes'
import { strings } from '../strings'
import { ExportStatus } from './ExportStatus'
import { useExport } from './useExport'

const t = strings.export

const list = (id: string, name: string): SourceList => ({
  id,
  name,
  kind: 'regular',
  shared: false,
})
const task = (id: string, status: SourceTask['status'] = 'notStarted'): SourceTask => ({
  id,
  title: id,
  status,
  importance: 'normal',
  categories: [],
  checklist: [],
  links: [],
  attachments: [],
})

const lists = [list('L1', 'Work'), list('L2', 'Home')]
const tasks = { L1: [task('a'), task('b', 'completed')], L2: [task('c')] }

/** The chooser's role: picks a format and calls download. */
function Harness(props: {
  reader: SourceReader
  includeCompleted: boolean
  save: (file: ExportFile) => void
  onReconnect: () => void
}) {
  const [format, setFormat] = useState<ExportFormat>('json')
  const exporter = useExport(props.reader, { save: props.save, timeZone: 'Europe/Berlin' })
  return (
    <>
      <select
        aria-label="format"
        value={format}
        onChange={(e) => setFormat(e.target.value as ExportFormat)}
      >
        {(['json', 'csv', 'markdown', 'ical', 'todoist'] as const).map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={exporter.state.kind === 'running'}
        onClick={() =>
          void exporter.download({ format, lists, includeCompleted: props.includeCompleted })
        }
      >
        go
      </button>
      <ExportStatus
        state={exporter.state}
        onRetry={() => void exporter.retry()}
        onReconnect={props.onReconnect}
      />
    </>
  )
}

function setup(reader = new FakeSourceReader(lists, tasks), includeCompleted = true) {
  const save = vi.fn((_file: ExportFile) => {})
  const onReconnect = vi.fn()
  render(
    <Harness
      reader={reader}
      includeCompleted={includeCompleted}
      save={save}
      onReconnect={onReconnect}
    />,
  )
  return { save, onReconnect }
}

const go = () => userEvent.click(screen.getByRole('button', { name: 'go' }))

describe('useExport and ExportStatus (task 2.3)', () => {
  it.each<[ExportFormat, RegExp]>([
    ['json', /^relist-microsoft-todo-\d{4}-\d{2}-\d{2}\.json$/],
    ['csv', /^relist-microsoft-todo-\d{4}-\d{2}-\d{2}\.csv$/],
    ['markdown', /^relist-microsoft-todo-\d{4}-\d{2}-\d{2}\.md$/],
    ['ical', /^relist-microsoft-todo-\d{4}-\d{2}-\d{2}\.ics$/],
    ['todoist', /^relist-todoist-\d{4}-\d{2}-\d{2}\.zip$/],
  ])('downloads %s and names the saved file', async (format, name) => {
    const { save } = setup()
    await userEvent.selectOptions(screen.getByLabelText('format'), format)
    await go()
    const status = await screen.findByRole('status')
    expect(save).toHaveBeenCalledTimes(1)
    const file = save.mock.calls[0]?.[0]
    expect(file?.name).toMatch(name)
    expect(status).toHaveTextContent(t.saved(file?.name ?? ''))
  })

  it('passes the completed-tasks choice through', async () => {
    const { save } = setup(undefined, false)
    await go()
    await screen.findByRole('status')
    const doc = JSON.parse(save.mock.calls[0]?.[0].content as string)
    expect(doc.lists[0].tasks.map((x: { title: string }) => x.title)).toEqual(['a'])
  })

  it('shows progress while reading', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const gate = deferred()
    const read = reader.readTasks.bind(reader)
    reader.readTasks = async (id) => {
      if (id === 'L2') await gate.promise
      return read(id)
    }
    const { save } = setup(reader)

    await go()
    expect(await screen.findByText(t.reading('Home', 1, 2))).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()

    gate.resolve()
    await screen.findByRole('status')
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('names the failing list, saves nothing and retries (spec: read failure)', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const read = reader.readTasks.bind(reader)
    let fail = true
    reader.readTasks = async (id) => {
      if (id === 'L2' && fail)
        throw new ProviderError('transient', 'down', { provider: 'microsoft', status: 503 })
      return read(id)
    }
    const { save } = setup(reader)

    await go()
    expect(await screen.findByText(t.failed('Home'))).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()

    fail = false
    await userEvent.click(screen.getByRole('button', { name: t.retry }))
    await screen.findByRole('status')
    expect(save).toHaveBeenCalledTimes(1)
  })

  it("asks to sign in again when Microsoft's session expired (spec: session expired)", async () => {
    const reader = new FakeSourceReader(lists, tasks)
    reader.readTasks = async () => {
      throw new ProviderError('auth', 'expired', { provider: 'microsoft', status: 401 })
    }
    const { save, onReconnect } = setup(reader)

    await go()
    expect(await screen.findByText(strings.authErrors.signInRequired)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.retry })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: strings.chooseLists.reconnect }))
    expect(onReconnect).toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
  })
})
