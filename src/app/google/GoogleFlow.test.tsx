import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProviderError, type SourceList, type SourceTask } from '@/core/domain'
import type { JournalStore } from '@/core/ports'
import { deferred, FakeSourceReader, FakeTargetWriter } from '@/core/testing/fakes'
import type { Services } from '../composition'
import { ServicesProvider } from '../services'
import { strings } from '../strings'
import { FakeGoogleAuth, FakeMicrosoftAuth } from '../testing/fakeAuth'
import { GoogleFlow } from './GoogleFlow'

const list = (id: string, name: string, kind: SourceList['kind'] = 'regular'): SourceList => ({
  id,
  name,
  kind,
  shared: false,
})
const task = (id: string, extra: Partial<SourceTask> = {}): SourceTask => ({
  id,
  title: `Task ${id}`,
  status: 'notStarted',
  importance: 'normal',
  categories: [],
  checklist: [],
  links: [],
  attachments: [],
  ...extra,
})

const lists = [list('L1', 'Tasks', 'default'), list('L2', 'Groceries')]
const tasks = {
  L1: [
    task('a', {
      checklist: [
        { id: 'c1', text: 'Step one', checked: false },
        { id: 'c2', text: 'Step two', checked: true },
      ],
    }),
    task('b', { importance: 'high' }),
  ],
  L2: [task('c')],
}

class MapJournal implements JournalStore {
  readonly entries = new Map<string, string>()
  get = (key: string) => this.entries.get(key)
  set = (key: string, id: string) => void this.entries.set(key, id)
  clear = () => this.entries.clear()
}

function setup(
  options: {
    googleLists?: { id: string; title: string }[]
    microsoftId?: string
    reader?: FakeSourceReader
  } = {},
) {
  const microsoftId = options.microsoftId ?? 'ms-1'
  const google = new FakeGoogleAuth()
  const writer = new FakeTargetWriter(
    options.googleLists ?? [
      { id: 'g-default', title: 'My Tasks' },
      { id: 'g-groceries', title: 'Groceries' },
    ],
  )
  const journal = new MapJournal()
  const services: Services = {
    microsoft: new FakeMicrosoftAuth({ id: microsoftId, label: 'anna@example.com' }),
    todoReader: options.reader ?? new FakeSourceReader(lists, tasks),
    google,
    tasksWriter: writer,
    journal,
    clock: { now: () => Date.now() },
  }
  const onBack = vi.fn()
  render(
    <ServicesProvider services={services}>
      <GoogleFlow
        microsoftAccount={{ id: microsoftId, label: 'anna@example.com' }}
        lists={lists}
        includeCompleted
        onBack={onBack}
        timeZone="Europe/Berlin"
      />
    </ServicesProvider>,
  )
  return { google, writer, journal, onBack }
}

const t = strings
const connect = async () =>
  userEvent.click(await screen.findByRole('button', { name: t.connectGoogle.connect }))
const toReview = async () => {
  await connect()
  await userEvent.click(await screen.findByRole('button', { name: t.connectGoogle.continue }))
  return screen.findByRole('button', { name: t.review.start })
}
const current = () =>
  within(screen.getByRole('navigation', { name: t.steps.label }))
    .getAllByRole('listitem')
    .find((li) => li.getAttribute('aria-current') === 'step')?.textContent

describe('Connect Google (task 6.4)', () => {
  it('prepares Google sign-in on open, then connects and shows the email (spec: successful sign-in)', async () => {
    const { google } = setup()
    expect(google.prepareCalls).toBe(1)
    expect(current()).toBe(`1${t.steps.connectGoogle}`)
    await connect()
    expect(await screen.findByText('anna.g@example.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.connectGoogle.continue })).toBeEnabled()
  })

  it('keeps the connect button disabled while Google sign-in loads', async () => {
    const google = new FakeGoogleAuth()
    const gate = deferred()
    google.prepareResult = gate.promise
    render(
      <ServicesProvider services={{ google, tasksWriter: new FakeTargetWriter() }}>
        <GoogleFlow
          microsoftAccount={{ id: 'ms', label: 'x' }}
          lists={lists}
          includeCompleted
          onBack={() => {}}
        />
      </ServicesProvider>,
    )
    expect(screen.getByRole('button', { name: t.connectGoogle.loading })).toBeDisabled()
    gate.resolve()
    expect(await screen.findByRole('button', { name: t.connectGoogle.connect })).toBeEnabled()
  })

  it('explains that Tasks access is required when it was not granted (spec: access not granted)', async () => {
    const { google } = setup()
    google.failWith = 'consentDeclined'
    await connect()
    expect(await screen.findByText(t.connectGoogle.tasksRequired)).toBeInTheDocument()
    expect(current()).toBe(`1${t.steps.connectGoogle}`)
  })

  it('explains a 403 from Google Tasks (API not enabled) instead of a vague error', async () => {
    const { writer } = setup()
    writer.listTaskLists = async () => {
      throw new ProviderError('permanent', 'denied', { provider: 'google', status: 403 })
    }
    await connect()
    await userEvent.click(await screen.findByRole('button', { name: t.connectGoogle.continue }))
    expect(await screen.findByText(t.connectGoogle.tasksApiOff)).toBeInTheDocument()
  })

  it('disconnects and revokes (spec: disconnect)', async () => {
    const { google } = setup()
    await connect()
    await userEvent.click(await screen.findByRole('button', { name: t.connectGoogle.disconnect }))
    expect(google.signOuts).toBe(1)
    expect(await screen.findByRole('button', { name: t.connectGoogle.connect })).toBeInTheDocument()
  })
})

describe('Review (task 6.5)', () => {
  it('shows targets, the name conflict and the estimate, and writes nothing before Start (spec: confirm)', async () => {
    const { writer } = setup()
    const start = await toReview()
    expect(current()).toBe(`2${t.steps.review}`)
    await waitFor(() => expect(start).toBeEnabled())

    expect(screen.getByText(t.review.target.googleDefault)).toBeInTheDocument()
    expect(screen.getByText(t.review.conflict('Groceries'))).toBeInTheDocument()
    // Default for a conflict is a new list (spec: resolve a name conflict).
    expect(screen.getByRole('radio', { name: t.review.createNew })).toBeChecked()
    expect(screen.getByText(/3 tasks, 2 subtasks/)).toBeInTheDocument()
    expect(screen.getByText(/Importance: kept as text/)).toBeInTheDocument()
    expect(writer.calls).toEqual([])

    await userEvent.click(start)
    await waitFor(() => expect(writer.calls.length).toBeGreaterThan(0))
  })

  it('merges into the existing list when chosen (spec: merge into existing)', async () => {
    const { writer } = setup()
    const start = await toReview()
    await userEvent.click(screen.getByRole('radio', { name: t.review.merge }))
    expect(await screen.findByText(`${t.review.target.existing}: Groceries`)).toBeInTheDocument()
    await waitFor(() => expect(start).toBeEnabled())
    await userEvent.click(start)
    await screen.findByRole('heading', { name: t.report.titleDone })
    expect(writer.calls.some((c) => c.method === 'createTaskList')).toBe(false)
    expect(
      writer.calls.filter((c) => c.method === 'createTask' && c.listId === 'g-groceries'),
    ).toHaveLength(1)
  })

  it('writes steps into notes instead of subtasks when the option is off', async () => {
    const { writer } = setup({ googleLists: [{ id: 'g-default', title: 'My Tasks' }] })
    const start = await toReview()
    await waitFor(() => expect(start).toBeEnabled())
    await userEvent.click(screen.getByLabelText(t.review.subtasks))
    await waitFor(() => expect(screen.getByText(/3 tasks, 0 subtasks/)).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: t.review.start }))
    await screen.findByRole('heading', { name: t.report.titleDone })
    expect(writer.calls.filter((c) => c.method === 'createTask')).toHaveLength(3)
  })
})

describe('Migrate and report (tasks 6.6, 6.7)', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:report')
    URL.revokeObjectURL = vi.fn()
  })
  afterEach(() => vi.restoreAllMocks())

  it('shows progress, can pause and resume, and warns before leaving (spec: live progress)', async () => {
    const { writer } = setup({ googleLists: [{ id: 'g-default', title: 'My Tasks' }] })
    const hold = deferred()
    writer.gate = (_call, index) =>
      index === 1 ? { when: 'before', until: hold.promise } : undefined
    await userEvent.click(
      await toReview().then(async (b) => {
        await waitFor(() => expect(b).toBeEnabled())
        return b
      }),
    )

    expect(await screen.findByRole('heading', { name: t.migrate.title })).toBeInTheDocument()
    expect(current()).toBe(`3${t.steps.migrate}`)
    expect(screen.getByText(/created, 0 skipped, 0 failed of 6/)).toBeInTheDocument()

    const leave = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(leave)
    expect(leave.defaultPrevented).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: t.migrate.pause }))
    hold.resolve()
    expect(await screen.findByText(t.migrate.paused)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: t.migrate.resume }))
    expect(await screen.findByRole('heading', { name: t.report.titleDone })).toBeInTheDocument()
    expect(screen.getByText(t.report.summary(6, 0, 0))).toBeInTheDocument()
  })

  it('pauses for a Google reconnect and continues where it stopped (spec: token expired)', async () => {
    const { writer, google } = setup({ googleLists: [{ id: 'g-default', title: 'My Tasks' }] })
    let expired = true
    writer.failure = (call) =>
      call.method === 'createTask' && call.task.title === 'Task b' && expired
        ? {
            error: new ProviderError('auth', 'expired', {
              provider: 'google',
              reason: 'signInRequired',
            }),
          }
        : undefined
    const start = await toReview()
    await waitFor(() => expect(start).toBeEnabled())
    await userEvent.click(start)

    const reconnect = await screen.findByRole('button', { name: t.migrate.reconnect('Google') })
    expired = false
    const signIn = vi.spyOn(google, 'signIn')
    await userEvent.click(reconnect)
    expect(signIn).toHaveBeenCalled()
    expect(await screen.findByRole('heading', { name: t.report.titleDone })).toBeInTheDocument()
    // Nothing was created twice.
    const titles = writer.calls
      .filter((c) => c.method === 'createTask')
      .map((c) => (c.method === 'createTask' ? c.task.title : ''))
    expect(titles.filter((x) => x === 'Task a')).toHaveLength(1)
  })

  it('refuses to continue with a different Google account after a reconnect', async () => {
    const { writer, google } = setup({ googleLists: [{ id: 'g-default', title: 'My Tasks' }] })
    let expired = true
    writer.failure = (call) =>
      call.method === 'createTask' && call.task.title === 'Task b' && expired
        ? {
            error: new ProviderError('auth', 'expired', {
              provider: 'google',
              reason: 'signInRequired',
            }),
          }
        : undefined
    const start = await toReview()
    await waitFor(() => expect(start).toBeEnabled())
    await userEvent.click(start)
    const reconnect = await screen.findByRole('button', { name: t.migrate.reconnect('Google') })

    expired = false
    google.nextAccount = { id: 'someone-else', label: 'other@example.com' }
    const before = writer.calls.length
    await userEvent.click(reconnect)
    expect(await screen.findByText(t.migrate.otherAccount('Google'))).toBeInTheDocument()
    expect(writer.calls).toHaveLength(before)
    expect(google.signOuts).toBe(1)

    google.nextAccount = { id: 'g-sub-1', label: 'anna.g@example.com' }
    await userEvent.click(screen.getByRole('button', { name: t.migrate.reconnect('Google') }))
    expect(await screen.findByRole('heading', { name: t.report.titleDone })).toBeInTheDocument()
  })

  it('lists failures, retries them, downloads a report and forgets the journal (spec: final report)', async () => {
    const { writer, journal } = setup({ googleLists: [{ id: 'g-default', title: 'My Tasks' }] })
    let broken = true
    writer.failure = (call) =>
      call.method === 'createTask' && call.task.title === 'Task c' && broken
        ? { error: new ProviderError('permanent', 'bad', { provider: 'google', status: 400 }) }
        : undefined
    const start = await toReview()
    await waitFor(() => expect(start).toBeEnabled())
    await userEvent.click(start)

    await screen.findByRole('heading', { name: t.report.titleDone })
    expect(screen.getByText('Task c')).toBeInTheDocument()
    expect(screen.getByText(t.report.summary(5, 0, 1))).toBeInTheDocument()

    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const clicks: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicks.push(this.download)
    })
    await userEvent.click(screen.getByRole('button', { name: t.report.download }))
    expect(clicks[0]).toMatch(/^outdo-report-\d{4}-\d{2}-\d{2}\.json$/)
    expect(fetchSpy).not.toHaveBeenCalled()
    vi.unstubAllGlobals()

    broken = false
    await userEvent.click(screen.getByRole('button', { name: t.report.retryFailed }))
    expect(await screen.findByText(t.report.summary(6, 0, 0))).toBeInTheDocument()

    expect(journal.entries.size).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: t.report.forget }))
    expect(await screen.findByText(t.report.forgotten)).toBeInTheDocument()
    expect(journal.entries.size).toBe(0)
  })

  it('skips what an earlier run already created, even after a reload (spec: re-run after interruption)', async () => {
    const first = setup({ googleLists: [{ id: 'g-default', title: 'My Tasks' }] })
    let start = await toReview()
    await waitFor(() => expect(start).toBeEnabled())
    await userEvent.click(start)
    await screen.findByRole('heading', { name: t.report.titleDone })
    expect(first.writer.calls).toHaveLength(6)
    cleanup()

    // A new page with the same journal and Google account: nothing is written again.
    render(
      <ServicesProvider
        services={{
          todoReader: new FakeSourceReader(lists, tasks),
          google: first.google,
          tasksWriter: first.writer,
          journal: first.journal,
          clock: { now: () => Date.now() },
        }}
      >
        <GoogleFlow
          microsoftAccount={{ id: 'ms-1', label: 'anna@example.com' }}
          lists={lists}
          includeCompleted
          onBack={() => {}}
          timeZone="Europe/Berlin"
        />
      </ServicesProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: t.connectGoogle.continue }))
    start = await screen.findByRole('button', { name: t.review.start })
    await waitFor(() => expect(start).toBeEnabled())
    await userEvent.click(start)
    expect(await screen.findByText(t.report.summary(0, 6, 0))).toBeInTheDocument()
    expect(first.writer.calls).toHaveLength(6)
    expect(screen.getAllByText(t.report.reasons.alreadyMigrated).length).toBeGreaterThan(0)
  })
})

describe('Review fixes', () => {
  it('loads Google sign-in again after "Try again"', async () => {
    const { google } = setup()
    await screen.findByRole('button', { name: t.connectGoogle.connect })
    cleanup()
    const failing = new FakeGoogleAuth()
    failing.prepareResult = Promise.reject(new Error('blocked'))
    failing.prepareResult.catch(() => {})
    render(
      <ServicesProvider services={{ google: failing, tasksWriter: new FakeTargetWriter() }}>
        <GoogleFlow
          microsoftAccount={{ id: 'm', label: 'm' }}
          lists={lists}
          includeCompleted
          onBack={() => {}}
        />
      </ServicesProvider>,
    )
    expect(await screen.findByText(t.connectGoogle.loadFailed)).toBeInTheDocument()
    failing.prepareResult = Promise.resolve()
    await userEvent.click(screen.getByRole('button', { name: t.connectGoogle.tryAgain }))
    expect(await screen.findByRole('button', { name: t.connectGoogle.connect })).toBeEnabled()
    expect(failing.prepareCalls).toBe(2)
    expect(google.prepareCalls).toBe(1)
  })

  it('stops on the report, without a way back to Start, when the journal cannot be written', async () => {
    const { journal, writer } = setup({ googleLists: [{ id: 'g-default', title: 'My Tasks' }] })
    journal.set = () => {
      throw new Error('QuotaExceededError')
    }
    const start = await toReview()
    await waitFor(() => expect(start).toBeEnabled())
    await userEvent.click(start)
    expect(await screen.findByRole('heading', { name: t.report.titleStopped })).toBeInTheDocument()
    expect(screen.getByText(t.report.journalUnavailable)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.review.start })).not.toBeInTheDocument()
    expect(writer.calls.length).toBeLessThanOrEqual(1)
  })

  it('reconnects Microsoft from the review when the sign-in expired while reading', async () => {
    const reader = new FakeSourceReader(lists, tasks)
    const read = reader.readTasks.bind(reader)
    let expired = true
    reader.readTasks = async (id) => {
      if (expired)
        throw new ProviderError('auth', 'expired', {
          provider: 'microsoft',
          reason: 'signInRequired',
        })
      return read(id)
    }
    setup({ reader, microsoftId: 'a1' })
    await connect()
    await userEvent.click(await screen.findByRole('button', { name: t.connectGoogle.continue }))
    const reconnect = await screen.findByRole('button', { name: t.review.reconnect('Microsoft') })
    expired = false
    await userEvent.click(reconnect)
    await waitFor(() => expect(screen.getByRole('button', { name: t.review.start })).toBeEnabled())
  })
})
