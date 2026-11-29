import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ProviderError, type SourceList, type SourceTask } from '@/core/domain'
import { Discovery } from '@/core/engine'
import { deferred, FakeSourceReader } from '@/core/testing/fakes'
import { strings } from '../../strings'
import { ChooseLists, type ListSelection } from './ChooseLists'

const t = strings.chooseLists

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
  onContinue = () => {},
}: {
  reader: FakeSourceReader
  onContinue?: () => void
}) {
  const [discovery] = useState(() => new Discovery(reader))
  const [selection, setSelection] = useState<ListSelection>({
    chosen: new Map(),
    includeCompleted: true,
  })
  return (
    <ChooseLists
      discovery={discovery}
      selection={selection}
      onSelectionChange={setSelection}
      onReconnect={() => {}}
      onBack={() => {}}
      onContinue={onContinue}
    />
  )
}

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

  it('selects all, then none, and blocks Continue without a selection', async () => {
    const onContinue = vi.fn()
    render(<Harness reader={new FakeSourceReader(lists, tasks)} onContinue={onContinue} />)
    await screen.findByText(t.summary(2, 4))

    await userEvent.click(screen.getByRole('button', { name: t.selectAll }))
    expect(screen.getByText(t.summary(3, 5))).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: t.selectNone }))
    expect(screen.getByText(t.noneSelected)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: strings.wizard.continue })).toBeDisabled()

    await userEvent.click(row('Groceries').getByRole('checkbox'))
    await userEvent.click(screen.getByRole('button', { name: strings.wizard.continue }))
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

  it('lets the user choose while counting, and waits for the chosen lists before Continue', async () => {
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
    expect(screen.getByRole('button', { name: strings.wizard.continue })).toBeDisabled()

    slow.resolve()
    expect(await screen.findByText(t.summary(2, 4))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: strings.wizard.continue })).toBeEnabled()
    expect(screen.queryByText(t.progress(2, 3))).not.toBeInTheDocument()
  })
})
