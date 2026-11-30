import { HttpResponse, http } from 'msw/http'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { HttpClient } from '../http/http-client'
import { answerBatch, GRAPH, todoTask } from './__fixtures__/graph'
import { GRAPH_BASE_URL, GraphReader } from './reader'

/**
 * Request budget of readTasks (spec: microsoft-todo-source "Bounded request
 * count"). A fake Graph that supports more or less of `$expand`, and counts
 * every request by kind.
 */

type Mode = 'expand-both' | 'expand-checklist' | 'expand-none'

const server = setupServer()
let mode: Mode = 'expand-both'
let requests: string[] = []
/** Slots in use at Graph right now (a batch counts 4) and the highest seen. */
let inFlight = 0
let peak = 0
const delay = () => new Promise((r) => setTimeout(r, 2))

const checklist = (taskId: string) => [
  { id: `${taskId}-c1`, displayName: 'Step one', isChecked: true },
  { id: `${taskId}-c2`, displayName: 'Step two', isChecked: false },
]
const links = (taskId: string) => [
  { webUrl: `https://example.com/${taskId}`, displayName: 'Source', applicationName: 'Web' },
]

function tasksPage(expand: string | null, count: number) {
  const wantsChecklist = expand?.split(',').includes('checklistItems') ?? false
  const wantsLinks = expand?.split(',').includes('linkedResources') ?? false
  return {
    value: Array.from({ length: count }, (_, i) => {
      const id = `t${i}`
      return todoTask(id, {
        ...(wantsChecklist ? { checklistItems: checklist(id) } : {}),
        ...(wantsLinks ? { linkedResources: links(id) } : {}),
      })
    }),
  }
}

function accepts(expand: string | null): boolean {
  if (!expand) return true
  if (mode === 'expand-both') return true
  if (mode === 'expand-checklist') return expand === 'checklistItems'
  return false
}

/** Counts a request as in flight while it is answered (outer requests only). */
async function track<T>(weight: number, answer: () => Promise<T> | T): Promise<T> {
  inFlight += weight
  peak = Math.max(peak, inFlight)
  try {
    await delay()
    return await answer()
  } finally {
    inFlight -= weight
  }
}

const graphHandlers = (taskCount: number, batching = true) => [
  http.post(`${GRAPH}/$batch`, async ({ request }) => {
    requests.push('batch')
    if (!batching) return HttpResponse.json({ error: { code: 'BadRequest' } }, { status: 400 })
    return track(4, () => answerBatch(request))
  }),
  http.get(`${GRAPH}/me/todo/lists/:list/tasks`, ({ request }) => {
    const expand = new URL(request.url).searchParams.get('$expand')
    requests.push(expand ? `tasks?$expand=${expand}` : 'tasks')
    if (!accepts(expand)) return HttpResponse.json({ error: {} }, { status: 400 })
    return track(1, () => HttpResponse.json(tasksPage(expand, taskCount)))
  }),
  http.get(`${GRAPH}/me/todo/lists/:list/tasks/:task/checklistItems`, ({ params, request }) => {
    if (!request.headers.has('authorization')) {
      return HttpResponse.json({ value: checklist(String(params.task)) }) // inside a batch
    }
    requests.push('checklistItems')
    return track(1, () => HttpResponse.json({ value: checklist(String(params.task)) }))
  }),
  http.get(`${GRAPH}/me/todo/lists/:list/tasks/:task/linkedResources`, ({ params, request }) => {
    if (!request.headers.has('authorization')) {
      return HttpResponse.json({ value: links(String(params.task)) }) // inside a batch
    }
    requests.push('linkedResources')
    return track(1, () => HttpResponse.json({ value: links(String(params.task)) }))
  }),
]

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  requests = []
  inFlight = 0
  peak = 0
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

const count = (kind: string) => requests.filter((r) => r === kind).length

describe('readTasks request budget (spec: bounded request count)', () => {
  it.each<[Mode, string[]]>([
    ['expand-both', ['tasks?$expand=checklistItems,linkedResources']],
    [
      'expand-checklist',
      [
        'tasks?$expand=checklistItems,linkedResources',
        'tasks?$expand=checklistItems',
        ...Array(5).fill('batch'),
      ],
    ],
    [
      'expand-none',
      [
        'tasks?$expand=checklistItems,linkedResources',
        'tasks?$expand=checklistItems',
        'tasks',
        ...Array(10).fill('batch'),
      ],
    ],
  ])('reads 100 tasks with %s in the expected requests', async (m, expected) => {
    mode = m
    server.use(...graphHandlers(100))
    const tasks = await reader().readTasks('L1')
    expect(tasks).toHaveLength(100)
    expect(tasks[0]?.checklist).toHaveLength(2)
    expect(tasks[99]?.links).toHaveLength(1)
    expect(requests).toEqual(expected)
    expect(count('checklistItems') + count('linkedResources')).toBe(0)
  })

  it('reads the same tasks with and without batching (spec: same result as sequential reading)', async () => {
    mode = 'expand-none'
    server.use(...graphHandlers(45))
    const batched = await reader().readTasks('L1')
    server.resetHandlers()
    server.use(...graphHandlers(45, false))
    requests = []
    const single = await reader().readTasks('L1')
    expect(single).toEqual(batched)
    expect(count('batch')).toBe(1) // refused once, then single requests
    expect(count('checklistItems')).toBe(45)
  })

  it('falls back to single requests, at most 4 at a time, when Graph refuses batching (task 4.2)', async () => {
    mode = 'expand-checklist'
    server.use(...graphHandlers(30, false))
    const r = reader()
    const tasks = await r.readTasks('L1')
    expect(tasks).toHaveLength(30)
    expect(tasks.every((t) => t.links.length === 1)).toBe(true)
    expect(count('linkedResources')).toBe(30)
    expect(peak).toBeLessThanOrEqual(4)
    expect(peak).toBeGreaterThan(1)
    // The session remembers it: the next list does not try to batch again.
    requests = []
    await r.readTasks('L2')
    expect(count('batch')).toBe(0)
  })

  it('never has more than 4 slots in use while 3 lists are read at once (spec: concurrency limit)', async () => {
    mode = 'expand-none'
    server.use(...graphHandlers(60))
    const r = reader()
    const results = await Promise.all(['L1', 'L2', 'L3'].map((id) => r.readTasks(id)))
    expect(results.map((t) => t.length)).toEqual([60, 60, 60])
    expect(peak).toBe(4)
  })

  it('stops reading pieces after a failure in single mode (no more requests)', async () => {
    mode = 'expand-checklist'
    server.use(...graphHandlers(40, false))
    server.use(
      http.get(`${GRAPH}/me/todo/lists/:list/tasks/:task/linkedResources`, () => {
        requests.push('linkedResources')
        return HttpResponse.json({ error: {} }, { status: 403 })
      }),
    )
    await expect(reader().readTasks('L1')).rejects.toMatchObject({ kind: 'permanent' })
    await new Promise((r) => setTimeout(r, 20))
    expect(count('linkedResources')).toBeLessThanOrEqual(4)
  })
})
