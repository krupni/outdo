import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { type ExportFile, ProviderError, type SourceList, type SourceTask } from '@/core/domain'
import { Discovery } from '@/core/engine'
import { deferred, FakeSourceReader } from '@/core/testing/fakes'
import type { DestinationId } from '../../destinations'
import { strings } from '../../strings'
import { ChooseLists, type ListSelection } from './ChooseLists'

const t = strings.chooseLists
const c = strings.choose

const list = (
  id: string,
  name: string,
  kind: SourceList['kind'] = 'regular',
  shared = false,
): SourceList => ({
  id,
  name,
  kind,
  shared,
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

const lists = [
  list('L1', 'Tasks', 'default'),
  list('L2', 'Groceries', 'regular', true),
  list('L3', 'Flagged', 'flaggedEmails'),
]
const tasks = {
  L1: [task('a'), task('b'), task('c', 'completed')],
  L2: [task('d')],
  L3: [task('e')],
}

function Harness({
  reader,
  onContinueToGoogle = () => {},
  onDisconnect = () => {},
  googleAvailable = true,
  initialDestination = 'google',
  save = () => {},
}: {
  reader: FakeSourceReader
  onContinueToGoogle?: () => void
  onDisconnect?: () => void
  googleAvailable?: boolean
  initialDestination?: DestinationId
  save?: (file: ExportFile) => void
}) {
  const [discovery] = useState(() => new Discovery(reader))
  const [selection, setSelection] = useState<ListSelection>({
    chosen: new Map(),
    includeCompleted: true,
  })
  const [destination, setDestination] = useState<DestinationId>(initialDestination)
  return (
    <ChooseLists
      discovery={discovery}
      reader={reader}
      account={{ id: 'a1', label: 'anna@example.com' }}
      selection={selection}
      onSelectionChange={setSelection}
      destination={destination}
      onDestinationChange={setDestination}
      googleAvailable={googleAvailable}
      onContinueToGoogle={onContinueToGoogle}
      onDisconnect={onDisconnect}
      onReconnect={() => {}}
      exportOptions={{ save, timeZone: 'Europe/Berlin' }}
    />
  )
}

const continueButton = () => screen.getByRole('button', { name: c.continueToGoogle })
const radio = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}`) })

const row = (name: string) => {
  const item = screen.getByText(name).closest('li')
  if (!item) throw new Error(`no row for ${name}`)
  return within(item)
}

describe('ChooseLists', () => {
  it('shows every list with counts and badges; flagged email is off by default (spec)', async () => {
    render(<Harness reader={new FakeSourceReader(lists, tasks)} />)
    expect(await screen.findByText(t.summary(2, 4))).toBeInTheDocument()

    expect(row('Tasks').getByText(`${t.tasks(3)} · ${t.completedPart(1)}`)).toBeInTheDocument()
    expect(row('Tasks').getByText(t.badges.default)).toBeInTheDocument()
    expect(row('Groceries').getByText(t.badges.shared)).toBeInTheDocument()
    expect(row('Tasks').getByRole('checkbox')).toBeChecked()
    expect(row('Flagged').getByRole('checkbox')).not.toBeChecked()
    expect(row('Flagged').getByText(t.flaggedHint)).toBeInTheDocument()
  })

  it('excludes completed tasks from the count when asked (spec: exclude completed)', async () => {
    render(<Harness reader={new FakeSourceReader(lists, tasks)} />)
    await screen.findByText(t.summary(2, 4))
    await userEvent.click(screen.getByLabelText(t.includeCompleted))
    expect(screen.getByText(t.summary(2, 3))).toBeInTheDocument()
  })

  it('selects all, then none, and blocks the main action without a selection (spec: nothing selected)', async () => {
    const onContinue = vi.fn()
    render(<Harness reader={new FakeSourceReader(lists, tasks)} onContinueToGoogle={onContinue} />)
    await screen.findByText(t.summary(2, 4))

    await userEvent.click(screen.getByRole('button', { name: t.selectAll }))
    expect(screen.getByText(t.summary(3, 5))).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: t.selectNone }))
    expect(screen.getByText(t.noneSelected)).toBeInTheDocument()
    expect(continueButton()).toBeDisabled()

    await userEvent.click(row('Groceries').getByRole('checkbox'))
    await userEvent.click(continueButton())
    expect(onContinue).toHaveBeenCalledOnce()
  })

  it('marks a list that cannot be read and retries it (spec: persistent failure)', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const original = reader.countTasks.bind(reader)
    let fail = true
    reader.countTasks = async (id) => {
      if (id === 'L2' && fail)
        throw new ProviderError('transient', 'down', { provider: 'microsoft' })
      return original(id)
    }
    render(<Harness reader={reader} />)
    expect(await screen.findByText(t.listFailed)).toBeInTheDocument()
    expect(row('Groceries').getByRole('checkbox')).toBeDisabled()

    fail = false
    await userEvent.click(row('Groceries').getByRole('button', { name: t.retry }))
    expect(await row('Groceries').findByText(t.tasks(1))).toBeInTheDocument()
    expect(row('Groceries').getByRole('checkbox')).toBeChecked()
  })

  it('lets the user choose while counting, and waits for the chosen lists before continuing to Google', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const original = reader.countTasks.bind(reader)
    const slow = deferred()
    reader.countTasks = async (id) => {
      if (id === 'L2') await slow.promise
      return original(id)
    }
    render(<Harness reader={reader} />)
    await screen.findByText(t.progress(2, 3))
    expect(row('Groceries').getByRole('checkbox')).toBeEnabled()
    expect(row('Groceries').getByRole('checkbox')).toBeChecked()
    expect(screen.getByText(t.waitingForCounts)).toBeInTheDocument()
    expect(continueButton()).toBeDisabled()

    slow.resolve()
    expect(await screen.findByText(t.summary(2, 4))).toBeInTheDocument()
    expect(continueButton()).toBeEnabled()
    expect(screen.queryByText(t.progress(2, 3))).not.toBeInTheDocument()
  })

  it('shows the account and disconnects (spec: disconnect)', async () => {
    const onDisconnect = vi.fn()
    render(<Harness reader={new FakeSourceReader(lists, tasks)} onDisconnect={onDisconnect} />)
    expect(screen.getByText('anna@example.com')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: strings.microsoft.disconnect }))
    expect(onDisconnect).toHaveBeenCalledOnce()
  })
})

describe('Destination choice (tasks 5.1–5.3)', () => {
  const renderFile = (props: Partial<Parameters<typeof Harness>[0]> = {}) =>
    render(
      <Harness
        reader={new FakeSourceReader(lists, tasks)}
        initialDestination="csv"
        googleAvailable={false}
        {...props}
      />,
    )

  it('mentions Google Tasks in the lead only when it is available (files-first-without-google 1.1)', async () => {
    const { unmount } = renderFile()
    await screen.findByText(t.summary(2, 4))
    expect(screen.getByText(c.destinationLeadFilesOnly)).toBeInTheDocument()
    expect(screen.queryByText(c.destinationLead)).toBeNull()
    unmount()
    renderFile({ googleAvailable: true })
    await screen.findByText(t.summary(2, 4))
    expect(screen.getByText(c.destinationLead)).toBeInTheDocument()
  })

  it('offers six destinations with hints, CSV chosen (spec: default destination)', async () => {
    renderFile()
    await screen.findByText(t.summary(2, 4))
    const group = screen.getByRole('group', { name: c.destinationTitle })
    expect(within(group).getAllByRole('radio')).toHaveLength(6)
    expect(radio('CSV')).toBeChecked()
    expect(radio('Todoist CSV')).toHaveAccessibleDescription(strings.destinations.todoist.hint)
    expect(screen.getByRole('button', { name: c.download('CSV') })).toBeEnabled()
  })

  it('disables Google with the reason when it is not configured (spec: Google not configured)', () => {
    renderFile()
    expect(radio('Google Tasks')).toBeDisabled()
    expect(radio('Google Tasks')).toHaveAccessibleDescription(
      strings.destinations.google.unavailable,
    )
  })

  it('moves the choice with arrow keys and the label follows (spec: keyboard choice)', async () => {
    renderFile()
    await screen.findByText(t.summary(2, 4))
    radio('CSV').focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(radio('JSON')).toBeChecked()
    expect(screen.getByRole('button', { name: c.download('JSON') })).toBeInTheDocument()
    await userEvent.keyboard('{ArrowRight}')
    expect(radio('Markdown')).toBeChecked()
    expect(screen.getByRole('button', { name: c.download('Markdown') })).toBeInTheDocument()
  })

  it.each([
    ['iCalendar', 'iCalendar'],
    ['Todoist CSV', 'Todoist CSV'],
  ])('labels the action for %s', async (name, short) => {
    renderFile()
    await userEvent.click(radio(name))
    expect(screen.getByRole('button', { name: c.download(short) })).toBeInTheDocument()
  })

  it('labels the action for Google when it is available', async () => {
    renderFile({ googleAvailable: true })
    await userEvent.click(radio('Google Tasks'))
    expect(continueButton()).toBeInTheDocument()
  })

  it('downloads in place, keeps the lists and downloads another format (spec: export in place)', async () => {
    const save = vi.fn((_file: ExportFile) => {})
    renderFile({ save })
    await screen.findByText(t.summary(2, 4))

    await userEvent.click(screen.getByRole('button', { name: c.download('CSV') }))
    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent(/^Saved outdo-microsoft-todo-.*\.csv\./)
    expect(save).toHaveBeenCalledTimes(1)
    expect(row('Tasks').getByRole('checkbox')).toBeChecked()

    await userEvent.click(radio('Markdown'))
    await userEvent.click(screen.getByRole('button', { name: c.download('Markdown') }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    const markdown = save.mock.calls[1]?.[0]
    expect(markdown?.name).toMatch(/\.md$/)
    expect(markdown?.content).toContain('Tasks')
    expect(markdown?.content).toContain('Groceries')
    expect(markdown?.content).not.toContain('Flagged')
  })

  it('locks lists and destination while the download runs', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const gate = deferred()
    const read = reader.readTasks.bind(reader)
    reader.readTasks = async (id) => {
      await gate.promise
      return read(id)
    }
    const save = vi.fn()
    renderFile({ reader, save })
    await screen.findByText(t.summary(2, 4))

    await userEvent.click(screen.getByRole('button', { name: c.download('CSV') }))
    expect(await screen.findByRole('progressbar')).toBeInTheDocument()
    expect(radio('JSON')).toBeDisabled()
    expect(row('Tasks').getByRole('checkbox')).toBeDisabled()
    // The action button itself shows that work is going on.
    const busy = screen.getByRole('button', { name: c.preparing })
    expect(busy).toBeDisabled()
    expect(busy).toHaveAttribute('aria-busy', 'true')
    // The sticky bar shows the progress next to the button, without announcing it twice.
    const bar = within(busy.parentElement as HTMLElement)
    const barText = bar.getByText(strings.export.reading(0, 2))
    expect(barText).toHaveAttribute('aria-live', 'off')

    gate.resolve()
    await screen.findByRole('status')
    expect(radio('JSON')).toBeEnabled()
    expect(screen.getByRole('button', { name: c.download('CSV') })).toBeEnabled()
    expect(save).toHaveBeenCalledOnce()
  })

  it('names a list that fails during the download (spec: read failure)', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const read = reader.readTasks.bind(reader)
    reader.readTasks = async (id) => {
      if (id === 'L2') throw new ProviderError('transient', 'down', { provider: 'microsoft' })
      return read(id)
    }
    const save = vi.fn()
    renderFile({ reader, save })
    await screen.findByText(t.summary(2, 4))
    await userEvent.click(screen.getByRole('button', { name: c.download('CSV') }))
    expect(await screen.findByText(strings.export.failed('Groceries'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: strings.export.retry })).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })

  it('offers to sign in again when the session expired (spec: session expired)', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    reader.readTasks = async () => {
      throw new ProviderError('auth', 'expired', { provider: 'microsoft', status: 401 })
    }
    renderFile({ reader })
    await screen.findByText(t.summary(2, 4))
    await userEvent.click(screen.getByRole('button', { name: c.download('CSV') }))
    expect(await screen.findByText(strings.authErrors.signInRequired)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.reconnect })).toBeInTheDocument()
  })
})
