import { HttpResponse, http } from 'msw/http'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { HttpClient } from '../http/http-client'
import { GOOGLE_TASKS_BASE_URL, GoogleTasksWriter } from './writer'

const BASE = GOOGLE_TASKS_BASE_URL
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function writer() {
  return new GoogleTasksWriter(
    new HttpClient({
      provider: 'google',
      baseUrl: BASE,
      tokens: { getAccessToken: async () => 'token' },
      sleep: async () => {},
    }),
  )
}

/** A tiny in-memory Google Tasks list that honours `parent` and `previous`. */
function fakeList(listId: string) {
  type Row = { id: string; title: string; notes: string; parent?: string }
  const rows: Row[] = []
  const calls: { search: string; body: Record<string, unknown> }[] = []
  let next = 1
  server.use(
    http.post(`${BASE}/lists/${listId}/tasks`, async ({ request }) => {
      const url = new URL(request.url)
      const body = (await request.json()) as Record<string, unknown>
      calls.push({ search: url.search, body })
      const parent = url.searchParams.get('parent') ?? undefined
      const previous = url.searchParams.get('previous')
      const row: Row = {
        id: `g${next++}`,
        title: String(body.title),
        notes: String(body.notes ?? ''),
        ...(parent ? { parent } : {}),
      }
      // Google inserts at the top of its siblings unless `previous` is given.
      const siblings = rows.filter((r) => r.parent === row.parent)
      const index = previous
        ? rows.indexOf(siblings.find((r) => r.id === previous) as Row) + 1
        : rows.indexOf(siblings[0] as Row)
      rows.splice(index < 0 ? rows.length : index, 0, row)
      return HttpResponse.json({ kind: 'tasks#task', id: row.id, title: row.title })
    }),
  )
  return { rows, calls }
}

describe('GoogleTasksWriter (task 5.4)', () => {
  it('lists every page of task lists', async () => {
    server.use(
      http.get(`${BASE}/users/@me/lists`, ({ request }) => {
        const token = new URL(request.url).searchParams.get('pageToken')
        return HttpResponse.json(
          token === 'p2'
            ? { items: [{ id: 'L3', title: 'Work' }] }
            : {
                items: [
                  { id: 'L1', title: 'My Tasks' },
                  { id: 'L2', title: 'Home' },
                ],
                nextPageToken: 'p2',
              },
        )
      }),
    )
    expect(await writer().listTaskLists()).toEqual([
      { id: 'L1', title: 'My Tasks' },
      { id: 'L2', title: 'Home' },
      { id: 'L3', title: 'Work' },
    ])
  })

  it('reads the default list and creates a list', async () => {
    let created: unknown
    server.use(
      http.get(`${BASE}/users/@me/lists/@default`, () =>
        HttpResponse.json({ id: 'D', title: 'My Tasks' }),
      ),
      http.post(`${BASE}/users/@me/lists`, async ({ request }) => {
        created = await request.json()
        return HttpResponse.json({ id: 'N', title: 'Groceries' })
      }),
    )
    const w = writer()
    expect(await w.getDefaultList()).toEqual({ id: 'D', title: 'My Tasks' })
    expect(await w.createTaskList('Groceries')).toEqual({ id: 'N', title: 'Groceries' })
    expect(created).toEqual({ title: 'Groceries' })
  })

  it('creates a task with Google field names and a midnight-UTC due date', async () => {
    const { calls } = fakeList('L1')
    const { id } = await writer().createTask(
      'L1',
      {
        title: 'Pay rent',
        notes: 'Bank transfer',
        status: 'completed',
        due: '2026-03-10',
        completedAt: '2026-03-09T18:00:00.000Z',
      },
      {},
    )
    expect(id).toBe('g1')
    expect(calls[0]).toEqual({
      search: '',
      body: {
        title: 'Pay rent',
        notes: 'Bank transfer',
        status: 'completed',
        due: '2026-03-10T00:00:00.000Z',
        completed: '2026-03-09T18:00:00.000Z',
      },
    })
  })

  it('keeps source order and nests subtasks with parent and previous (spec: order, subtasks)', async () => {
    const { rows, calls } = fakeList('L1')
    const w = writer()
    const task = (title: string) => ({ title, notes: '', status: 'needsAction' as const })
    const a = await w.createTask('L1', task('A'), {})
    const b = await w.createTask('L1', task('B'), { previousId: a.id })
    await w.createTask('L1', task('C'), { previousId: b.id })
    const s1 = await w.createTask('L1', task('B.1'), { parentId: b.id })
    await w.createTask('L1', task('B.2'), { parentId: b.id, previousId: s1.id })

    expect(rows.filter((r) => !r.parent).map((r) => r.title)).toEqual(['A', 'B', 'C'])
    expect(rows.filter((r) => r.parent === b.id).map((r) => r.title)).toEqual(['B.1', 'B.2'])
    expect(calls.map((c) => c.search)).toEqual([
      '',
      '?previous=g1',
      '?previous=g2',
      '?parent=g2',
      '?parent=g2&previous=g4',
    ])
  })

  it('lists tasks updated since a time, all pages, without deleted ones', async () => {
    const queries: string[] = []
    server.use(
      http.get(`${BASE}/lists/L1/tasks`, ({ request }) => {
        const params = new URL(request.url).searchParams
        queries.push(params.toString())
        return HttpResponse.json(
          params.get('pageToken') === 'p2'
            ? { items: [{ id: 't3', title: 'C', parent: 't1' }] }
            : {
                items: [
                  { id: 't1', title: 'A', notes: 'n' },
                  { id: 't2', title: 'B', deleted: true },
                ],
                nextPageToken: 'p2',
              },
        )
      }),
    )
    const tasks = await writer().listTasksUpdatedSince('L1', '2026-03-10T08:00:00.000Z')
    expect(tasks).toEqual([
      { id: 't1', title: 'A', notes: 'n' },
      { id: 't3', title: 'C', notes: '', parentId: 't1' },
    ])
    const first = new URLSearchParams(queries[0])
    expect(first.get('updatedMin')).toBe('2026-03-10T08:00:00.000Z')
    expect(first.get('showCompleted')).toBe('true')
    expect(first.get('showHidden')).toBe('true')
    expect(first.get('showDeleted')).toBe('false')
  })

  it('encodes list ids in paths', async () => {
    let pathname = ''
    server.use(
      http.post(`${BASE}/lists/*`, ({ request }) => {
        pathname = new URL(request.url).pathname
        return HttpResponse.json({ id: 'x' })
      }),
    )
    await writer().createTask('a/b?c', { title: 't', notes: '', status: 'needsAction' }, {})
    expect(pathname).toBe('/tasks/v1/lists/a%2Fb%3Fc/tasks')
  })

  it('treats an unreadable create response as possibly applied (transient, ADR 0011)', async () => {
    server.use(
      http.post(`${BASE}/lists/L1/tasks`, () => HttpResponse.json({ title: 'SECRET TITLE' })),
    )
    const error = await writer()
      .createTask('L1', { title: 't', notes: '', status: 'needsAction' }, {})
      .catch((e: unknown) => e)
    expect(error).toMatchObject({ kind: 'transient', provider: 'google' })
    expect(String((error as Error).message)).toContain('at id')
    expect(String((error as Error).message)).not.toContain('SECRET')
  })

  it('retries a rate-limited create and creates the task once (spec: rate limited)', async () => {
    let calls = 0
    server.use(
      http.post(`${BASE}/lists/L1/tasks`, () => {
        calls++
        return calls === 1
          ? HttpResponse.json(
              { error: { code: 403, errors: [{ reason: 'rateLimitExceeded' }] } },
              { status: 403 },
            )
          : HttpResponse.json({ id: 'once' })
      }),
    )
    const { id } = await writer().createTask(
      'L1',
      { title: 't', notes: '', status: 'needsAction' },
      {},
    )
    expect(id).toBe('once')
    expect(calls).toBe(2)
  })

  it('fails a malformed read with a permanent, field-level error', async () => {
    server.use(
      http.get(`${BASE}/users/@me/lists`, () => HttpResponse.json({ items: [{ title: 'x' }] })),
    )
    await expect(writer().listTaskLists()).rejects.toMatchObject({ kind: 'permanent' })
  })
})
