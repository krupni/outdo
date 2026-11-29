import { describe, expect, it } from 'vitest'
import {
  type ListMapping,
  mapLists,
  ProviderError,
  type SourceList,
  type SourceTask,
} from '../domain'
import {
  deferred,
  FakeClock,
  FakeSourceReader,
  FakeTargetWriter,
  forever,
  MemoryJournalStore,
  type WriterCall,
} from '../testing/fakes'
import type { PlanOptions } from './plan'
import { MigrationSession } from './session'

const accounts = { source: 'ms-account', target: 'google-account' }
const options: PlanOptions = {
  subtasks: true,
  keepDetails: true,
  timeZone: 'Europe/Berlin',
  includeCompleted: true,
}

const list = (id: string, name: string, kind: SourceList['kind'] = 'regular'): SourceList => ({
  id,
  name,
  kind,
  shared: false,
})

function task(id: string, overrides: Partial<SourceTask> = {}): SourceTask {
  return {
    id,
    title: id,
    status: 'notStarted',
    importance: 'normal',
    categories: [],
    checklist: [],
    links: [],
    attachments: [],
    ...overrides,
  }
}

const isTaskCall = (call: WriterCall) => call.method === 'createTask'
const titled = (title: string) => (call: WriterCall) =>
  call.method === 'createTask' && call.task.title === title
const googleError = (kind: ProviderError['kind'], status?: number) =>
  new ProviderError(kind, `${kind} failure`, {
    provider: 'google',
    ...(status ? { status } : {}),
  })
const tick = () => new Promise((resolve) => setTimeout(resolve))

function setup(
  lists: SourceList[],
  tasks: Record<string, SourceTask[]>,
  shared: { journal?: MemoryJournalStore; writer?: FakeTargetWriter } = {},
) {
  const clock = new FakeClock()
  const writer = shared.writer ?? new FakeTargetWriter(undefined, clock)
  const journal = shared.journal ?? new MemoryJournalStore()
  const reader = new FakeSourceReader(lists, tasks)
  const session = new MigrationSession({ reader, writer, journal, clock, accounts })
  const mappings: ListMapping[] = mapLists(lists, [{ id: 'g-default', title: 'My Tasks' }])
  return { session, writer, journal, reader, mappings }
}

const work = list('L-work', 'Work')
const inbox = list('L-inbox', 'Tasks', 'default')
const five = { 'L-work': ['1', '2', '3', '4', '5'].map((id) => task(id)) }
const withSteps = task('B', {
  checklist: [
    { id: 'b1', text: 'B step 1', checked: false },
    { id: 'b2', text: 'B step 2', checked: true },
  ],
})
const workTitles = (writer: FakeTargetWriter) => writer.titles(writer.listByTitle('Work')?.id ?? '')

describe('MigrationSession — happy path', () => {
  it('writes nothing until start (spec: review before writing)', async () => {
    const { session, writer, mappings } = setup([work], { 'L-work': [task('A')] })
    await session.load(mappings, options)
    expect(session.getSnapshot().status).toBe('ready')
    expect(session.getSnapshot().plan?.totals.tasks).toBe(1)
    expect(writer.calls).toEqual([])
  })

  it('migrates lists, tasks and subtasks in source order (spec: order preserved)', async () => {
    const { session, writer, mappings } = setup([inbox, work], {
      'L-inbox': [task('Inbox 1')],
      'L-work': [task('A'), withSteps, task('C')],
    })
    await session.load(mappings, options)
    await session.start()

    const snapshot = session.getSnapshot()
    expect(snapshot.status).toBe('done')
    expect(snapshot.busy).toBe(false)
    expect(writer.titles('g-default')).toEqual(['Inbox 1'])
    expect(workTitles(writer)).toEqual(['A', 'B', '  B step 1', '  B step 2', 'C'])
    expect(snapshot.progress).toEqual({ total: 7, created: 7, skipped: 0, failed: 0 })
  })

  it('uses tasks already read during discovery instead of reading again', async () => {
    const { session, reader, mappings } = setup([work], { 'L-work': [task('A')] })
    await session.load(mappings, options, (listId) =>
      listId === 'L-work' ? [task('Z')] : undefined,
    )
    expect(reader.readCalls).toEqual([])
    expect(session.getSnapshot().plan?.lists[0]?.tasks.map((t) => t.payload.title)).toEqual(['Z'])
  })

  it('notifies subscribers and keeps the snapshot stable between changes', async () => {
    const { session, mappings } = setup([work], { 'L-work': [task('A')] })
    let notified = 0
    const unsubscribe = session.subscribe(() => notified++)
    const before = session.getSnapshot()
    expect(session.getSnapshot()).toBe(before)
    await session.load(mappings, options)
    expect(notified).toBeGreaterThan(0)
    expect(session.getSnapshot()).not.toBe(before)
    unsubscribe()
  })
})

describe('MigrationSession — pause, cancel, re-auth', () => {
  it('pauses after the current item and resumes without duplicates', async () => {
    const { session, writer, mappings } = setup([work], five)
    await session.load(mappings, options)
    writer.failure = (_call, index) => {
      if (index === 2) void session.pause() // during the 2nd task
      return undefined
    }
    await session.start()
    expect(session.getSnapshot()).toMatchObject({ status: 'paused', busy: false })
    expect(writer.createdTaskCount).toBe(2)

    writer.failure = undefined
    await Promise.all([session.resume(), session.resume()]) // a double click is harmless
    expect(session.getSnapshot().status).toBe('done')
    expect(writer.calls.filter(isTaskCall)).toHaveLength(5)
    expect(workTitles(writer)).toEqual(['1', '2', '3', '4', '5'])
  })

  it('cancel stops new writes and keeps what was created (spec: cancel)', async () => {
    const { session, writer, mappings } = setup([work], five)
    await session.load(mappings, options)
    writer.failure = (_call, index) => {
      if (index === 2) void session.cancel()
      return undefined
    }
    await session.start()
    const snapshot = session.getSnapshot()
    expect(snapshot.status).toBe('cancelled')
    expect(writer.createdTaskCount).toBe(2)
    expect(snapshot.results.filter((r) => r.kind === 'task').map((r) => r.title)).toEqual([
      '1',
      '2',
    ])
  })

  it('pauses for re-authorization and continues where it stopped (spec: token expired)', async () => {
    const { session, writer, mappings } = setup([work], five)
    await session.load(mappings, options)
    let failedOnce = false
    writer.failure = (call) => {
      if (!failedOnce && titled('3')(call)) {
        failedOnce = true
        return { error: googleError('auth', 401) }
      }
      return undefined
    }
    await session.start()
    expect(session.getSnapshot()).toMatchObject({ status: 'needsReauth', reauth: 'google' })
    expect(writer.createdTaskCount).toBe(2)

    await session.resume()
    expect(session.getSnapshot().status).toBe('done')
    expect(writer.createdTaskCount).toBe(5)
    expect(session.getSnapshot().reauth).toBeUndefined()
  })
})

describe('MigrationSession — no overlapping runs (review: race)', () => {
  it('a new run waits for the in-flight write of a cancelled one', async () => {
    const { session, writer, mappings } = setup([work], five)
    await session.load(mappings, options)
    const slow = deferred()
    writer.gate = (call) =>
      titled('2')(call) ? { when: 'before', until: slow.promise } : undefined

    const firstRun = session.start()
    while (writer.calls.filter(isTaskCall).length < 2) await tick()
    const cancelled = session.cancel()
    expect(session.getSnapshot()).toMatchObject({ status: 'cancelled', busy: true })

    const restarted = (async () => {
      await session.reset()
      await session.load(mappings, options)
      await session.start()
    })()
    await tick()
    writer.gate = undefined
    slow.resolve()
    await Promise.all([firstRun, cancelled, restarted])

    expect(session.getSnapshot().status).toBe('done')
    expect(writer.createdTaskCount).toBe(5)
    expect(workTitles(writer)).toEqual(['1', '2', '3', '4', '5'])
  })

  it('refuses to forget previous migrations while a run is paused', async () => {
    const { session, writer, mappings } = setup([work], five)
    await session.load(mappings, options)
    writer.failure = (_call, index) => {
      if (index === 1) void session.pause()
      return undefined
    }
    await session.start()
    await expect(session.forgetPreviousMigrations()).rejects.toThrow('paused')
  })
})

describe('MigrationSession — failures', () => {
  it('marks a failed task, skips its subtasks, continues, and can retry', async () => {
    const { session, writer, mappings } = setup([work], {
      'L-work': [task('A'), withSteps, task('C')],
    })
    await session.load(mappings, options)
    writer.failure = (call) =>
      titled('B')(call) ? { error: googleError('permanent', 400) } : undefined
    await session.start()

    let snapshot = session.getSnapshot()
    expect(snapshot.status).toBe('done')
    expect(snapshot.progress).toMatchObject({ created: 3, failed: 1, skipped: 2 })
    expect(snapshot.results.find((r) => r.title === 'B')).toMatchObject({
      outcome: 'failed',
      error: { kind: 'permanent', provider: 'google', status: 400 },
    })
    expect(snapshot.results.find((r) => r.title === 'B step 1')).toMatchObject({
      outcome: 'skipped',
      reason: 'parentFailed',
    })

    writer.failure = undefined
    await session.retryFailed()
    snapshot = session.getSnapshot()
    expect(snapshot.status).toBe('done')
    expect(snapshot.progress).toMatchObject({ created: 6, failed: 0, skipped: 0 })
    expect(writer.createdTaskCount).toBe(5)
  })

  it('skips the tasks of a list that could not be created', async () => {
    const { session, writer, mappings } = setup([work], { 'L-work': [task('A')] })
    await session.load(mappings, options)
    writer.failure = (call) =>
      call.method === 'createTaskList' ? { error: googleError('permanent', 400) } : undefined
    await session.start()
    expect(session.getSnapshot().results.map((r) => [r.kind, r.outcome, r.reason])).toEqual([
      ['list', 'failed', undefined],
      ['task', 'skipped', 'listFailed'],
    ])
  })

  it('records why the Google default list could not be used', async () => {
    const { session, writer, mappings } = setup([inbox], { 'L-inbox': [task('A')] })
    await session.load(mappings, options)
    writer.getDefaultList = async () => {
      throw googleError('permanent', 404)
    }
    await session.start()
    expect(session.getSnapshot().results[0]).toMatchObject({
      kind: 'list',
      outcome: 'failed',
      error: { kind: 'permanent', status: 404 },
    })
  })

  it('reports which list could not be read, without provider text', async () => {
    const { session, reader, mappings } = setup([work], {})
    reader.readTasks = async () => {
      throw new ProviderError('transient', 'Service unavailable: <html>', {
        provider: 'microsoft',
        status: 503,
      })
    }
    await session.load(mappings, options)
    expect(session.getSnapshot()).toMatchObject({
      status: 'failed',
      error: {
        reason: 'readFailed',
        listId: 'L-work',
        error: { kind: 'transient', provider: 'microsoft', status: 503 },
      },
    })
    expect(JSON.stringify(session.getSnapshot())).not.toContain('Service unavailable')
  })

  it('pauses instead of failing everything when the quota runs out', async () => {
    const { session, writer, mappings } = setup([work], five)
    await session.load(mappings, options)
    writer.failure = (call) =>
      titled('3')(call) ? { error: googleError('throttled', 429) } : undefined
    await session.start()
    expect(session.getSnapshot()).toMatchObject({ status: 'paused', stopReason: 'rateLimited' })
    expect(session.getSnapshot().progress.failed).toBe(0)

    writer.failure = undefined
    await session.resume()
    expect(session.getSnapshot()).toMatchObject({ status: 'done', progress: { created: 6 } })
    expect(session.getSnapshot().stopReason).toBeUndefined()
    expect(workTitles(writer)).toEqual(['1', '2', '3', '4', '5'])
  })

  it('pauses as offline when a write keeps failing without being applied', async () => {
    const { session, writer, mappings } = setup([work], five)
    await session.load(mappings, options)
    writer.failure = (call) =>
      titled('2')(call) ? { error: googleError('transient', 503) } : undefined
    await session.start()
    expect(session.getSnapshot()).toMatchObject({ status: 'paused', stopReason: 'offline' })
    expect(writer.calls.filter(titled('2'))).toHaveLength(3)

    writer.failure = undefined
    await session.resume()
    expect(session.getSnapshot().status).toBe('done')
    expect(writer.createdTaskCount).toBe(5)
  })

  it('stops the run when the journal cannot be written', async () => {
    const journal = new MemoryJournalStore()
    const { session, writer, mappings } = setup([work], five, { journal })
    await session.load(mappings, options)
    journal.set = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }
    await session.start()
    expect(session.getSnapshot()).toMatchObject({
      status: 'failed',
      error: { reason: 'journalUnavailable' },
    })
    expect(writer.calls).toHaveLength(0)
  })
})

describe('MigrationSession — resume without duplicates (spec: re-run after interruption)', () => {
  it('a new run after an interruption at 40/100 creates exactly the remaining 60', async () => {
    const tasks = { 'L-work': Array.from({ length: 100 }, (_, i) => task(`task-${i + 1}`)) }
    const journal = new MemoryJournalStore()
    const first = setup([work], tasks, { journal })
    await first.session.load(first.mappings, options)
    first.writer.failure = (call) => {
      if (titled('task-40')(call)) void first.session.cancel()
      return undefined
    }
    await first.session.start()
    expect(first.writer.createdTaskCount).toBe(40)

    // Page reload: a fresh session with the same journal and Google account.
    const second = setup([work], tasks, { journal, writer: first.writer })
    const callsBefore = second.writer.calls.length
    await second.session.load(second.mappings, options)
    await second.session.start()

    const newCalls = second.writer.calls.slice(callsBefore)
    expect(newCalls.filter(isTaskCall)).toHaveLength(60)
    expect(newCalls.some((c) => c.method === 'createTaskList')).toBe(false)
    expect(second.session.getSnapshot().progress).toMatchObject({ created: 60, skipped: 41 })
    expect(workTitles(second.writer)).toEqual(tasks['L-work'].map((t) => t.title))
  })

  it('a tab closed after Google created a task does not create it again', async () => {
    const tasks = { 'L-work': [task('A'), task('B'), task('C')] }
    const journal = new MemoryJournalStore()
    const first = setup([work], tasks, { journal })
    await first.session.load(first.mappings, options)
    // B is written, but its response never arrives: the tab is closed.
    first.writer.gate = (call) =>
      titled('B')(call) ? { when: 'after', until: forever } : undefined
    void first.session.start()
    while (first.writer.createdTaskCount < 2) await tick()

    first.writer.gate = undefined
    const second = setup([work], tasks, { journal, writer: first.writer })
    await second.session.load(second.mappings, options)
    await second.session.start()

    expect(workTitles(second.writer)).toEqual(['A', 'B', 'C'])
    expect(second.session.getSnapshot().results.find((r) => r.title === 'B')).toMatchObject({
      outcome: 'created',
      recovered: true,
    })
  })

  it('forgetting previous migrations copies everything again', async () => {
    const journal = new MemoryJournalStore()
    const first = setup([work], { 'L-work': [task('A')] }, { journal })
    await first.session.load(first.mappings, options)
    await first.session.start()
    await first.session.forgetPreviousMigrations()

    const second = setup([work], { 'L-work': [task('A')] }, { journal })
    await second.session.load(second.mappings, options)
    await second.session.start()
    expect(second.session.getSnapshot().progress.created).toBe(2)
  })

  it('stores only opaque keys, pending markers and Google ids in the journal (privacy)', async () => {
    const journal = new MemoryJournalStore()
    const secret = task('T-1', {
      title: 'SECRET-TITLE',
      body: { contentType: 'text', content: 'SECRET-NOTES' },
      checklist: [{ id: 'c-1', text: 'SECRET-STEP', checked: false }],
    })
    const { session, writer, mappings } = setup(
      [list('L-1', 'SECRET-LIST')],
      { 'L-1': [secret] },
      { journal },
    )
    await session.load(mappings, options)
    await session.start()

    const listId = writer.listByTitle('SECRET-LIST')?.id ?? ''
    const googleIds = new Set([
      listId,
      writer.task(listId, 'SECRET-TITLE')?.id,
      writer.task(listId, 'SECRET-STEP')?.id,
    ])
    expect(journal.writes).toHaveLength(6) // pending + created for list, task and subtask
    for (const [key, value] of journal.writes) {
      expect(key).toMatch(/^op2-[0-9a-f]{32}$/)
      const allowed = /^pending:\d+$/.test(value) || googleIds.has(value)
      expect(allowed, `unexpected journal value ${value}`).toBe(true)
    }
  })
})

describe('MigrationSession — lost responses (task 2.6)', () => {
  it('finds a task whose create response was lost instead of creating it twice', async () => {
    const { session, writer, journal, mappings } = setup([work], {
      'L-work': [task('A'), task('B'), task('C')],
    })
    await session.load(mappings, options)
    writer.failure = (call) =>
      titled('B')(call) ? { error: googleError('transient'), afterWrite: true } : undefined
    await session.start()

    expect(workTitles(writer)).toEqual(['A', 'B', 'C'])
    expect(writer.createdTaskCount).toBe(3)
    const b = session.getSnapshot().results.find((r) => r.title === 'B')
    expect(b).toMatchObject({ outcome: 'created', recovered: true })
    expect(journal.get(b?.key ?? '')).toBe(
      writer.task(writer.listByTitle('Work')?.id ?? '', 'B')?.id,
    )
  })

  it('does not claim an earlier task with the same content', async () => {
    const { session, writer, mappings } = setup([work], {
      'L-work': [task('A1', { title: 'A' }), task('A2', { title: 'A' })],
    })
    await session.load(mappings, options)
    // The second "A" fails before anything is written: create it, don't match the first one.
    writer.failure = (_call, index) =>
      index === 2 ? { error: googleError('transient') } : undefined
    await session.start()
    expect(session.getSnapshot().progress).toMatchObject({ created: 3, failed: 0 })
    expect(workTitles(writer)).toEqual(['A', 'A'])
  })

  it('pauses rather than creating blindly when the lookup itself fails', async () => {
    const { session, writer, mappings } = setup([work], { 'L-work': [task('A')] })
    await session.load(mappings, options)
    writer.failure = (call) => (titled('A')(call) ? { error: googleError('transient') } : undefined)
    writer.listTasksUpdatedSince = async () => {
      throw googleError('transient')
    }
    await session.start()
    expect(session.getSnapshot()).toMatchObject({ status: 'paused', stopReason: 'offline' })
    expect(writer.calls.filter(titled('A'))).toHaveLength(1)
  })
})
