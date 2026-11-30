import { HttpResponse, http } from 'msw/http'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { ProviderError } from '../../core/domain'
import { HttpClient } from '../http/http-client'
import {
  attachmentsPage,
  batchHandler,
  completedTask,
  GRAPH,
  listsPage1,
  listsPage2,
  richTask,
  todoTask,
} from './__fixtures__/graph'
import { GRAPH_BASE_URL, GraphReader } from './reader'

const methods: string[] = []
const server = setupServer(
  batchHandler((sub) =>
    // Only To Do read endpoints (spec: batch content).
    methods.push(sub.url.startsWith('/me/todo/lists/') ? `batched ${sub.method}` : 'batched ?'),
  ),
)

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
  server.events.on('request:start', ({ request }) => {
    // A JSON batch is a POST that may only carry GETs (spec: batches contain only reads).
    methods.push(new URL(request.url).pathname === '/v1.0/$batch' ? 'batch' : request.method)
  })
})
afterEach(() => {
  server.resetHandlers()
  // The reader must never write to Microsoft To Do (spec: read-only behavior).
  expect(methods.every((m) => m === 'GET' || m === 'batch' || m === 'batched GET')).toBe(true)
  methods.length = 0
})
afterAll(() => server.close())

function reader() {
  const client = new HttpClient({
    provider: 'microsoft',
    baseUrl: GRAPH_BASE_URL,
    tokens: { getAccessToken: async () => 'token' },
    sleep: async () => {},
  })
  return new GraphReader(client)
}

const tasksUrl = (listId: string) => `${GRAPH}/me/todo/lists/${listId}/tasks`

describe('GraphReader.readLists', () => {
  it('reads every page and marks default, flagged-email and shared lists', async () => {
    server.use(
      http.get(`${GRAPH}/me/todo/lists`, ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.has('$skiptoken') ? listsPage2 : listsPage1,
        ),
      ),
    )
    expect(await reader().readLists()).toEqual([
      { id: 'list-default', name: 'Tasks', kind: 'default', shared: false },
      { id: 'list-flagged', name: 'Flagged email', kind: 'flaggedEmails', shared: false },
      { id: 'list-groceries', name: 'Groceries', kind: 'regular', shared: true },
      { id: 'list-future', name: 'From the future', kind: 'regular', shared: false },
    ])
  })
})

describe('GraphReader.countTasks', () => {
  it('counts with ids and statuses only, across pages', async () => {
    const queries: string[] = []
    server.use(
      http.get(tasksUrl('L'), ({ request }) => {
        const params = new URL(request.url).searchParams
        queries.push(params.get('$select') ?? '')
        return params.has('$skiptoken')
          ? HttpResponse.json({ value: [{ id: 't3', status: 'completed' }] })
          : HttpResponse.json({
              value: [
                { id: 't1', status: 'notStarted' },
                { id: 't2', status: 'completed' },
              ],
              '@odata.nextLink': `${tasksUrl('L')}?$select=id,status&$skiptoken=2`,
            })
      }),
    )
    await expect(reader().countTasks('L')).resolves.toEqual({ total: 3, completed: 2 })
    expect(queries).toEqual(['id,status', 'id,status'])
  })
})

describe('GraphReader.readTasks', () => {
  it('converts a rich task to the domain model', async () => {
    let query: URLSearchParams | undefined
    server.use(
      http.get(tasksUrl('list-1'), ({ request }) => {
        query = new URL(request.url).searchParams
        return HttpResponse.json({ value: [richTask, completedTask] })
      }),
      http.get(`${tasksUrl('list-1')}/task-rich/attachments`, ({ request }) => {
        expect(new URL(request.url).searchParams.get('$select')).toBe('name')
        return HttpResponse.json(attachmentsPage)
      }),
    )
    const [rich, done] = await reader().readTasks('list-1')

    expect(query?.get('$expand')).toBe('checklistItems,linkedResources')
    expect(query?.get('$top')).toBe('100')
    expect(rich).toEqual({
      id: 'task-rich',
      title: 'Plan the trip',
      body: {
        content: '<html><body><p>Book <b>hotel</b></p><ul><li>passport</li></ul></body></html>',
        contentType: 'html',
      },
      status: 'waitingOnOthers',
      importance: 'high',
      due: { dateTime: '2026-03-09T23:00:00.0000000', timeZone: 'UTC' },
      start: { dateTime: '2026-03-01T23:00:00.0000000', timeZone: 'UTC' },
      reminder: { dateTime: '2026-03-08T07:00:00.0000000', timeZone: 'UTC' },
      recurrence: {
        pattern: { type: 'weekly', interval: 2, daysOfWeek: ['monday', 'thursday'] },
        range: { type: 'noEnd', startDate: '2026-03-02' },
      },
      categories: ['Travel'],
      createdAt: '2026-01-05T22:30:00.1234567Z',
      checklist: [
        { id: 'check-1', text: 'Passport', checked: true },
        { id: 'check-2', text: 'Tickets', checked: false },
      ],
      links: [{ url: 'https://example.com/booking/123', name: 'Booking 123' }],
      attachments: ['ticket.pdf', 'map.png'],
    })
    expect(done).toMatchObject({
      status: 'completed',
      completedAt: { dateTime: '2026-02-01T00:00:00.0000000', timeZone: 'UTC' },
      checklist: [],
      attachments: [],
    })
    expect(done).not.toHaveProperty('body')
  })

  it('follows pagination until every task is read (spec: more tasks than one page)', async () => {
    const all = Array.from({ length: 150 }, (_, i) =>
      todoTask(`t-${i + 1}`, { checklistItems: [], linkedResources: [] }),
    )
    server.use(
      http.get(tasksUrl('big'), ({ request }) => {
        const second = new URL(request.url).searchParams.get('$skiptoken') === '100'
        return HttpResponse.json(
          second
            ? { value: all.slice(100) }
            : { value: all.slice(0, 100), '@odata.nextLink': `${tasksUrl('big')}?$skiptoken=100` },
        )
      }),
    )
    const tasks = await reader().readTasks('big')
    expect(tasks).toHaveLength(150)
    expect(tasks.at(-1)?.id).toBe('t-150')
  })

  it('falls back step by step on 400 for the first page, keeping $top', async () => {
    const queries: string[] = []
    server.use(
      http.get(tasksUrl('list-2'), ({ request }) => {
        const params = new URL(request.url).searchParams
        queries.push(params.toString())
        return params.has('$expand')
          ? HttpResponse.json({ error: { code: 'BadRequest' } }, { status: 400 })
          : HttpResponse.json({ value: [todoTask('t-1', { hasAttachments: true })] })
      }),
      http.get(`${tasksUrl('list-2')}/t-1/checklistItems`, () =>
        HttpResponse.json({ value: [{ id: 'c-1', displayName: 'Step', isChecked: false }] }),
      ),
      http.get(`${tasksUrl('list-2')}/t-1/linkedResources`, () =>
        HttpResponse.json({ value: [{ webUrl: 'https://example.com/x', displayName: 'X' }] }),
      ),
      http.get(`${tasksUrl('list-2')}/t-1/attachments`, () =>
        HttpResponse.json({ value: [{ name: 'a.txt' }] }),
      ),
    )
    const [task] = await reader().readTasks('list-2')
    expect(queries).toEqual([
      '%24top=100&%24expand=checklistItems%2ClinkedResources',
      '%24top=100&%24expand=checklistItems',
      '%24top=100',
    ])
    expect(task).toMatchObject({
      checklist: [{ id: 'c-1', text: 'Step', checked: false }],
      links: [{ url: 'https://example.com/x', name: 'X' }],
      attachments: ['a.txt'],
    })
  })

  it('does not fall back on errors other than 400', async () => {
    server.use(
      http.get(tasksUrl('denied'), () =>
        HttpResponse.json({ error: { code: 'Forbidden' } }, { status: 403 }),
      ),
    )
    const error = await reader()
      .readTasks('denied')
      .then(
        () => undefined,
        (e: unknown) => e,
      )
    expect(error).toMatchObject({ kind: 'permanent', status: 403 })
  })

  it('reads the full checklist when the expanded one was cut off', async () => {
    server.use(
      http.get(tasksUrl('long'), () =>
        HttpResponse.json({
          value: [
            todoTask('t-1', {
              checklistItems: [{ id: 'c-1', displayName: 'First', isChecked: false }],
              'checklistItems@odata.nextLink': `${tasksUrl('long')}/t-1/checklistItems?$skip=1`,
              linkedResources: [],
            }),
          ],
        }),
      ),
      http.get(`${tasksUrl('long')}/t-1/checklistItems`, () =>
        HttpResponse.json({
          value: [
            { id: 'c-1', displayName: 'First', isChecked: false },
            { id: 'c-2', displayName: 'Second', isChecked: true },
          ],
        }),
      ),
    )
    const [task] = await reader().readTasks('long')
    expect(task?.checklist.map((c) => c.id)).toEqual(['c-1', 'c-2'])
  })

  it('skips a task deleted while reading and keeps the rest', async () => {
    server.use(
      http.get(tasksUrl('moving'), () =>
        HttpResponse.json({
          value: [
            todoTask('gone', { hasAttachments: true, checklistItems: [], linkedResources: [] }),
            todoTask('kept', { checklistItems: [], linkedResources: [] }),
          ],
        }),
      ),
      http.get(`${tasksUrl('moving')}/gone/attachments`, () =>
        HttpResponse.json({ error: { code: 'ErrorItemNotFound' } }, { status: 404 }),
      ),
    )
    expect((await reader().readTasks('moving')).map((t) => t.id)).toEqual(['kept'])
  })

  it('lists attachment names without $select when Graph rejects it', async () => {
    const seen: string[] = []
    server.use(
      http.get(tasksUrl('att'), () =>
        HttpResponse.json({
          value: [todoTask('t', { hasAttachments: true, checklistItems: [], linkedResources: [] })],
        }),
      ),
      http.get(`${tasksUrl('att')}/t/attachments`, ({ request }) => {
        const url = new URL(request.url)
        seen.push(url.pathname)
        return url.searchParams.has('$select')
          ? HttpResponse.json({ error: { code: 'BadRequest' } }, { status: 400 })
          : HttpResponse.json({ value: [{ name: 'photo.jpg', size: 10 }] })
      }),
    )
    const [task] = await reader().readTasks('att')
    expect(task?.attachments).toEqual(['photo.jpg'])
    // Never the content endpoint.
    expect(seen.some((p) => p.endsWith('/$value'))).toBe(false)
  })

  it('keeps only http(s) links', async () => {
    server.use(
      http.get(tasksUrl('links'), () =>
        HttpResponse.json({
          value: [
            todoTask('t', {
              checklistItems: [],
              linkedResources: [
                { webUrl: 'javascript:alert(1)', displayName: 'Bad' },
                { webUrl: 'file:///etc/passwd' },
                { webUrl: 'http://example.com/ok' },
              ],
            }),
          ],
        }),
      ),
    )
    const [task] = await reader().readTasks('links')
    expect(task?.links).toEqual([{ url: 'http://example.com/ok' }])
  })

  it('maps every recurrence pattern and keeps unknown ones as a reportable loss', async () => {
    const recurring = (type: string, extra: object, range: object = { type: 'noEnd' }) =>
      todoTask(type, {
        checklistItems: [],
        linkedResources: [],
        recurrence: { pattern: { type, interval: 1, ...extra }, range },
      })
    server.use(
      http.get(tasksUrl('rec'), () =>
        HttpResponse.json({
          value: [
            recurring('daily', {}, { type: 'numbered', numberOfOccurrences: 5 }),
            recurring(
              'absoluteMonthly',
              { dayOfMonth: 15 },
              { type: 'endDate', endDate: '2026-12-31' },
            ),
            recurring('relativeMonthly', { daysOfWeek: ['friday'], index: 'last' }),
            recurring('absoluteYearly', { month: 3, dayOfMonth: 10 }),
            recurring('relativeYearly', { month: 11, daysOfWeek: ['thursday'], index: 'fourth' }),
            recurring('hourly', {}),
          ],
        }),
      ),
    )
    const tasks = await reader().readTasks('rec')
    expect(tasks.map((t) => t.recurrence)).toEqual([
      {
        pattern: { type: 'daily', interval: 1 },
        range: { type: 'numbered', numberOfOccurrences: 5 },
      },
      {
        pattern: { type: 'absoluteMonthly', interval: 1, dayOfMonth: 15 },
        range: { type: 'endDate', endDate: '2026-12-31' },
      },
      {
        pattern: { type: 'relativeMonthly', interval: 1, daysOfWeek: ['friday'], index: 'last' },
        range: { type: 'noEnd' },
      },
      {
        pattern: { type: 'absoluteYearly', interval: 1, month: 3, dayOfMonth: 10 },
        range: { type: 'noEnd' },
      },
      {
        pattern: {
          type: 'relativeYearly',
          interval: 1,
          month: 11,
          daysOfWeek: ['thursday'],
          index: 'fourth',
        },
        range: { type: 'noEnd' },
      },
      { pattern: { type: 'unknown', interval: 1 }, range: { type: 'noEnd' } },
    ])
  })

  it('tolerates new enum values instead of failing the read', async () => {
    server.use(
      http.get(tasksUrl('enum'), () =>
        HttpResponse.json({
          value: [
            todoTask('t', {
              status: 'unknownFutureValue',
              importance: 'extreme',
              checklistItems: [],
              linkedResources: [],
            }),
          ],
        }),
      ),
    )
    const [task] = await reader().readTasks('enum')
    expect(task).toMatchObject({ status: 'notStarted', importance: 'normal' })
  })

  it('fails with a field-level error, without values, on a malformed response (task 4.3)', async () => {
    server.use(
      http.get(tasksUrl('bad'), () =>
        HttpResponse.json({ value: [{ title: 'SECRET-TITLE', status: 'notStarted' }] }),
      ),
    )
    const error = await reader()
      .readTasks('bad')
      .then(
        () => undefined,
        (e: unknown) => e,
      )
    expect(error).toBeInstanceOf(ProviderError)
    expect(error).toMatchObject({ kind: 'permanent', provider: 'microsoft' })
    expect((error as Error).message).toContain('value.0.id')
    expect((error as Error).message).not.toContain('SECRET')
  })

  it('encodes list and task ids in request paths', async () => {
    const id = 'AAMkAD/abc+=='
    let seenPath = ''
    server.use(
      http.get(`${GRAPH}/me/todo/lists/:listId/tasks`, ({ request }) => {
        seenPath = new URL(request.url).pathname
        return HttpResponse.json({ value: [] })
      }),
    )
    await reader().readTasks(id)
    expect(seenPath).toBe('/v1.0/me/todo/lists/AAMkAD%2Fabc%2B%3D%3D/tasks')
  })
})
