import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { type ExportFile, ProviderError, type SourceList, type SourceTask } from '@/core/domain'
import { deferred, FakeSourceReader } from '@/core/testing/fakes'
import { strings } from '../../strings'
import { Export } from './Export'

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

function setup(reader = new FakeSourceReader(lists, tasks), includeCompleted = true) {
  const save = vi.fn((_file: ExportFile) => {})
  const onBack = vi.fn()
  const onReconnect = vi.fn()
  render(
    <Export
      reader={reader}
      lists={lists}
      includeCompleted={includeCompleted}
      onBack={onBack}
      onReconnect={onReconnect}
      save={save}
      timeZone="Europe/Berlin"
    />,
  )
  return { save, onBack, onReconnect, reader }
}

const downloadButton = () => screen.getByRole('button', { name: t.download })

describe('Export step (task 3.2)', () => {
  it('offers every format with a hint, Todoist mentioning completed tasks', () => {
    setup()
    for (const format of Object.values(t.formats)) {
      expect(screen.getByRole('radio', { name: format.label })).toHaveAccessibleDescription(
        format.hint,
      )
    }
    expect(t.formats.todoist.hint).toMatch(/completed tasks are left out/i)
    expect(screen.getByRole('radio', { name: 'JSON' })).toBeChecked()
  })

  it.each([
    ['JSON', /^relist-microsoft-todo-\d{4}-\d{2}-\d{2}\.json$/],
    ['CSV', /^relist-microsoft-todo-\d{4}-\d{2}-\d{2}\.csv$/],
    ['Markdown', /^relist-microsoft-todo-\d{4}-\d{2}-\d{2}\.md$/],
    ['iCalendar (.ics)', /^relist-microsoft-todo-\d{4}-\d{2}-\d{2}\.ics$/],
    ['Todoist CSV', /^relist-todoist-\d{4}-\d{2}-\d{2}\.zip$/],
  ])('downloads %s', async (label, name) => {
    const { save } = setup()
    await userEvent.click(screen.getByRole('radio', { name: label }))
    await userEvent.click(downloadButton())
    await screen.findByText(/^Saved /)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0]?.[0].name).toMatch(name)
  })

  it('passes the completed-tasks choice through', async () => {
    const { save } = setup(undefined, false)
    await userEvent.click(downloadButton())
    await screen.findByText(/^Saved /)
    const doc = JSON.parse(save.mock.calls[0]?.[0].content as string)
    expect(doc.lists[0].tasks.map((x: { title: string }) => x.title)).toEqual(['a'])
  })

  it('shows progress while reading and locks the form', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const gate = deferred()
    const read = reader.readTasks.bind(reader)
    reader.readTasks = async (id) => {
      if (id === 'L2') await gate.promise
      return read(id)
    }
    const { save } = setup(reader)

    await userEvent.click(downloadButton())
    expect(await screen.findByText(t.reading('Home', 1, 2))).toBeInTheDocument()
    expect(downloadButton()).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'CSV' })).toBeDisabled()
    expect(save).not.toHaveBeenCalled()

    gate.resolve()
    await screen.findByText(/^Saved /)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('names the failing list, saves nothing and retries (spec: a list fails to read)', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const read = reader.readTasks.bind(reader)
    let fail = true
    reader.readTasks = async (id) => {
      if (id === 'L2' && fail)
        throw new ProviderError('transient', 'down', { provider: 'microsoft', status: 503 })
      return read(id)
    }
    const { save } = setup(reader)

    await userEvent.click(downloadButton())
    expect(await screen.findByText(t.failed('Home'))).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()

    fail = false
    await userEvent.click(screen.getByRole('button', { name: t.retry }))
    await screen.findByText(/^Saved /)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it("asks to sign in again when Microsoft's session expired", async () => {
    const reader = new FakeSourceReader(lists, tasks)
    reader.readTasks = async () => {
      throw new ProviderError('auth', 'expired', { provider: 'microsoft', status: 401 })
    }
    const { save, onReconnect } = setup(reader)

    await userEvent.click(downloadButton())
    expect(await screen.findByText(strings.authErrors.signInRequired)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.retry })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: strings.chooseLists.reconnect }))
    expect(onReconnect).toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
  })

  it('goes back to the list selection', async () => {
    const { onBack } = setup()
    await userEvent.click(screen.getByRole('button', { name: strings.wizard.back }))
    expect(onBack).toHaveBeenCalled()
  })
})
