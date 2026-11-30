import { HttpResponse, http } from 'msw/http'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { ProviderError } from '../../core/domain'
import {
  HttpClient,
  type HttpClientOptions,
  parseRetryAfter,
  path,
  type WaitInfo,
} from './http-client'

const BASE = 'https://api.example.test/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function client(overrides: Partial<HttpClientOptions> = {}) {
  const sleeps: number[] = []
  const waits: WaitInfo[] = []
  const instance = new HttpClient({
    provider: 'google',
    baseUrl: BASE,
    tokens: { getAccessToken: async () => 'SECRET-TOKEN' },
    sleep: async (ms) => {
      sleeps.push(ms)
    },
    now: () => Date.parse('2026-03-01T10:00:00Z'),
    random: () => 0.5,
    onWait: (info) => waits.push(info),
    ...overrides,
  })
  return { http: instance, sleeps, waits }
}

/** Responds with each response in turn (the last one repeats); counts requests. */
function sequence(method: 'get' | 'post', url: string, responses: Array<() => Response>) {
  let calls = 0
  server.use(
    http[method](url, () => {
      const respond = responses[Math.min(calls, responses.length - 1)]
      calls++
      return respond?.() ?? HttpResponse.json({})
    }),
  )
  return { count: () => calls }
}

const ok =
  (body: object = { id: 'x' }) =>
  () =>
    HttpResponse.json(body)
const status =
  (code: number, body: object = {}, headers: Record<string, string> = {}) =>
  () =>
    HttpResponse.json(body, { status: code, headers })
const googleReason = (reason: string) => ({ error: { code: 403, errors: [{ reason }] } })
const networkError = () => () => HttpResponse.error()

async function failure(promise: Promise<unknown>): Promise<ProviderError> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  )
  if (!(error instanceof ProviderError))
    throw new Error(`Expected a ProviderError, got ${String(error)}`)
  return error
}

describe('HttpClient — requests', () => {
  it('sends the token and query, and returns JSON', async () => {
    let seen: Request | undefined
    server.use(
      http.get(`${BASE}/lists`, ({ request }) => {
        seen = request
        return HttpResponse.json({ items: [1] })
      }),
    )
    const { http: api } = client({ headers: { Prefer: 'outlook.timezone="UTC"' } })
    await expect(api.get('/lists', { top: 100, skip: undefined })).resolves.toEqual({ items: [1] })
    expect(seen?.headers.get('authorization')).toBe('Bearer SECRET-TOKEN')
    expect(seen?.headers.get('prefer')).toBe('outlook.timezone="UTC"')
    expect(new URL(seen?.url ?? '').search).toBe('?top=100')
  })

  it('posts JSON bodies', async () => {
    let body: unknown
    server.use(
      http.post(`${BASE}/lists/L/tasks`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 't1' })
      }),
    )
    await expect(client().http.post('/lists/L/tasks', { title: 'A' })).resolves.toEqual({
      id: 't1',
    })
    expect(body).toEqual({ title: 'A' })
  })

  it('returns undefined for 204', async () => {
    sequence('get', `${BASE}/empty`, [() => new HttpResponse(null, { status: 204 })])
    await expect(client().http.get('/empty')).resolves.toBeUndefined()
  })

  it('treats an unreadable 2xx body as transient: reads retry, writes go to the engine', async () => {
    const read = sequence('get', `${BASE}/broken`, [
      () => new HttpResponse('not json', { status: 200 }),
      ok(),
    ])
    await expect(client().http.get('/broken')).resolves.toEqual({ id: 'x' })
    expect(read.count()).toBe(2)

    const write = sequence('post', `${BASE}/broken`, [
      () => new HttpResponse('<html>', { status: 200 }),
    ])
    expect((await failure(client().http.post('/broken', {}))).kind).toBe('transient')
    expect(write.count()).toBe(1)
  })

  it('encodes path segments so ids cannot change the path', () => {
    expect(path`/lists/${'a/b?c#d'}/tasks`).toBe('/lists/a%2Fb%3Fc%23d/tasks')
  })

  it.each(['', '.', '..'])('rejects the path segment %j', (segment) => {
    expect(() => path`/lists/${segment}/tasks`).toThrow(RangeError)
  })

  it('follows API links on the same origin only', async () => {
    sequence('get', `${BASE}/lists`, [ok({ page: 2 })])
    const { http: api } = client()
    await expect(api.getUrl(`${BASE}/lists?$skiptoken=abc`)).resolves.toEqual({ page: 2 })
    expect((await failure(api.getUrl('https://evil.example/steal'))).kind).toBe('permanent')
    expect((await failure(api.getUrl('not a url'))).kind).toBe('permanent')
  })
})

describe('HttpClient — auth', () => {
  it('maps 401 to auth without retrying', async () => {
    const endpoint = sequence('get', `${BASE}/lists`, [status(401)])
    const error = await failure(client().http.get('/lists'))
    expect(error).toMatchObject({ kind: 'auth', status: 401, provider: 'google' })
    expect(endpoint.count()).toBe(1)
  })

  it('passes token-source auth errors through without a request', async () => {
    const endpoint = sequence('get', `${BASE}/lists`, [ok()])
    const tokens = {
      getAccessToken: async () => {
        throw new ProviderError('auth', 'Sign in again', { provider: 'google' })
      },
    }
    expect((await failure(client({ tokens }).http.get('/lists'))).kind).toBe('auth')
    expect(endpoint.count()).toBe(0)
  })

  it('does not turn a token-source error into an ambiguous write', async () => {
    const endpoint = sequence('post', `${BASE}/x`, [ok()])
    const original = new ProviderError('transient', 'Token endpoint down', {
      provider: 'microsoft',
    })
    const tokens = {
      getAccessToken: async () => {
        throw original
      },
    }
    await expect(client({ tokens }).http.post('/x', {})).rejects.toBe(original)
    expect(endpoint.count()).toBe(0)
  })

  it('reports other token-source failures as auth, keeping only the error name', async () => {
    const tokens = {
      getAccessToken: async () => {
        throw new TypeError('login_hint=user@example.com failed')
      },
    }
    const error = await failure(client({ tokens }).http.get('/lists'))
    expect(error.kind).toBe('auth')
    expect(error.cause).toEqual({ name: 'TypeError' })
  })
})

describe('HttpClient — rate limits', () => {
  it('honors Retry-After on 429 and retries (reads and writes)', async () => {
    for (const method of ['get', 'post'] as const) {
      const endpoint = sequence(method, `${BASE}/x`, [
        status(429, {}, { 'Retry-After': '2' }),
        ok(),
      ])
      const { http: api, sleeps, waits } = client()
      await (method === 'get' ? api.get('/x') : api.post('/x', {}))
      expect(endpoint.count()).toBe(2)
      expect(sleeps).toEqual([2000])
      expect(waits).toEqual([
        { provider: 'google', reason: 'throttled', attempt: 1, delayMs: 2000 },
      ])
    }
  })

  it('retries a write on 403 rateLimitExceeded (certainly not applied)', async () => {
    const endpoint = sequence('post', `${BASE}/x`, [
      status(403, googleReason('rateLimitExceeded')),
      ok(),
    ])
    await expect(client().http.post('/x', {})).resolves.toEqual({ id: 'x' })
    expect(endpoint.count()).toBe(2)
  })

  it('gives up at once on a daily quota so the run can pause', async () => {
    const endpoint = sequence('post', `${BASE}/x`, [
      status(403, googleReason('dailyLimitExceeded')),
    ])
    expect((await failure(client().http.post('/x', {}))).kind).toBe('throttled')
    expect(endpoint.count()).toBe(1)
  })

  it('does not wait for a very long Retry-After', async () => {
    const endpoint = sequence('get', `${BASE}/x`, [status(429, {}, { 'Retry-After': '3600' })])
    const error = await failure(client().http.get('/x'))
    expect(error).toMatchObject({ kind: 'throttled', retryAfterMs: 3_600_000 })
    expect(endpoint.count()).toBe(1)
  })

  it('keeps retrying rate limits for up to a minute and a half (Google per-minute limits)', async () => {
    const throttledTimes = Array.from({ length: 8 }, () => status(429))
    const endpoint = sequence('post', `${BASE}/x`, [...throttledTimes, ok()])
    const { http: api, sleeps } = client()
    await expect(api.post('/x', {})).resolves.toEqual({ id: 'x' })
    expect(endpoint.count()).toBe(9)
    expect(sleeps.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(90_000)
  })

  it('gives up once the rate-limit budget is spent', async () => {
    sequence('get', `${BASE}/x`, [status(429)])
    const { http: api, sleeps } = client()
    expect((await failure(api.get('/x'))).kind).toBe('throttled')
    expect(sleeps.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(90_000)
  })

  it('treats 403 RESOURCE_EXHAUSTED as a rate limit', async () => {
    const endpoint = sequence('post', `${BASE}/x`, [
      status(403, { error: { code: 403, status: 'RESOURCE_EXHAUSTED' } }),
      ok(),
    ])
    await expect(client().http.post('/x', {})).resolves.toEqual({ id: 'x' })
    expect(endpoint.count()).toBe(2)
  })

  it('treats other 403s as permanent', async () => {
    sequence('get', `${BASE}/x`, [status(403, googleReason('forbidden'))])
    expect((await failure(client().http.get('/x'))).kind).toBe('permanent')
  })
})

describe('HttpClient — server and network errors (ADR 0011)', () => {
  it('retries a read on 5xx with exponential backoff and jitter', async () => {
    const endpoint = sequence('get', `${BASE}/x`, [status(503), status(502), status(500), ok()])
    const { http: api, sleeps } = client()
    await expect(api.get('/x')).resolves.toEqual({ id: 'x' })
    expect(endpoint.count()).toBe(4)
    // random() = 0.5 → 75 % of 500, 1000, 2000 ms
    expect(sleeps).toEqual([375, 750, 1500])
  })

  it('throws a write 5xx at once as transient (may have been applied)', async () => {
    const endpoint = sequence('post', `${BASE}/x`, [status(503), ok()])
    const error = await failure(client().http.post('/x', {}))
    expect(error).toMatchObject({ kind: 'transient', status: 503 })
    expect(endpoint.count()).toBe(1)
  })

  it('retries a read after a network error but not a write', async () => {
    const read = sequence('get', `${BASE}/x`, [networkError(), ok()])
    await expect(client().http.get('/x')).resolves.toEqual({ id: 'x' })
    expect(read.count()).toBe(2)

    const write = sequence('post', `${BASE}/y`, [networkError(), ok()])
    expect((await failure(client().http.post('/y', {}))).kind).toBe('transient')
    expect(write.count()).toBe(1)
  })

  it('stops after the maximum number of attempts', async () => {
    const endpoint = sequence('get', `${BASE}/x`, [status(500)])
    const error = await failure(client({ retry: { maxAttempts: 3 } }).http.get('/x'))
    expect(error).toMatchObject({ kind: 'transient', status: 500 })
    expect(endpoint.count()).toBe(3)
  })

  it('does not retry other 4xx', async () => {
    const endpoint = sequence('post', `${BASE}/x`, [status(400)])
    expect((await failure(client().http.post('/x', {}))).kind).toBe('permanent')
    expect(endpoint.count()).toBe(1)
  })
})

describe('HttpClient — privacy and pacing', () => {
  it('never puts response bodies, URLs or tokens into error messages', async () => {
    const secretUrl = `${BASE}/lists/SECRET-LIST/tasks`
    for (const respond of [
      status(400, { error: 'SECRET-BODY' }),
      status(500, { error: 'SECRET-BODY' }),
      networkError(),
    ]) {
      sequence('post', secretUrl, [respond])
      const error = await failure(
        client().http.post('/lists/SECRET-LIST/tasks', { title: 'SECRET-TITLE' }),
      )
      const exposed = `${error.message} ${error.stack ?? ''} ${String(error.cause)} ${JSON.stringify(error.cause)}`
      expect(exposed).not.toMatch(/SECRET/)
    }
  })

  it('never puts an unreadable 2xx body into the error cause', async () => {
    sequence('post', `${BASE}/x`, [() => new HttpResponse('<html>SECRET-BODY', { status: 200 })])
    const error = await failure(client().http.post('/x', {}))
    expect(JSON.stringify(error.cause)).toBe('{"name":"SyntaxError"}')
  })

  it('spaces requests at least minIntervalMs apart, also when they overlap', async () => {
    sequence('get', `${BASE}/x`, [ok()])
    const sequential = client({ minIntervalMs: 200 })
    await sequential.http.get('/x')
    await sequential.http.get('/x')
    await sequential.http.get('/x')
    expect(sequential.sleeps).toEqual([200, 400])

    const concurrent = client({ minIntervalMs: 200 })
    await Promise.all([
      concurrent.http.get('/x'),
      concurrent.http.get('/x'),
      concurrent.http.get('/x'),
    ])
    expect(concurrent.sleeps.sort((a, b) => a - b)).toEqual([200, 400])
  })
})

describe('parseRetryAfter', () => {
  const now = Date.parse('2026-03-01T10:00:00Z')
  it.each([
    ['5', 5000],
    ['0', 0],
    ['Sun, 01 Mar 2026 10:00:30 GMT', 30_000],
    ['Sun, 01 Mar 2026 09:00:00 GMT', 0],
  ])('%s → %d ms', (value, ms) => {
    expect(parseRetryAfter(value, now)).toBe(ms)
  })

  it('ignores missing or invalid values', () => {
    expect(parseRetryAfter(null, now)).toBeUndefined()
    expect(parseRetryAfter('soon', now)).toBeUndefined()
  })
})

describe('HttpClient.getBatch (ADR 0013)', () => {
  type Sub = { id: string; method: string; url: string }
  const batchUrl = `${BASE}/$batch`

  /** Answers each batch with `answer(sub, round)`; records every batch body. */
  function batchServer(
    answer: (sub: Sub, round: number) => { status: number; body?: unknown; headers?: object },
  ) {
    const bodies: { requests: Sub[] }[] = []
    server.use(
      http.post(batchUrl, async ({ request }) => {
        const body = (await request.json()) as { requests: Sub[] }
        bodies.push(body)
        const round = bodies.length
        return HttpResponse.json({
          responses: body.requests.map((sub) => ({ id: sub.id, ...answer(sub, round) })),
        })
      }),
    )
    return bodies
  }

  const gets = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: String(i), path: path`/lists/${`L ${i}`}/items` }))

  it('sends GET sub-requests only, relative to the base URL, and returns them in order', async () => {
    const bodies = batchServer((sub) => ({ status: 200, body: { value: [sub.url] } }))
    const { http: c } = client()
    const results = await c.getBatch([
      { id: 'a', path: '/lists/1/items', query: { $select: 'name' } },
      { id: 'b', path: path`/lists/${'x/y'}/items` },
    ])
    expect(bodies).toHaveLength(1)
    expect(bodies[0]?.requests).toEqual([
      { id: 'a', method: 'GET', url: '/lists/1/items?%24select=name' },
      { id: 'b', method: 'GET', url: '/lists/x%2Fy/items' },
    ])
    expect(results.map((r) => [r.id, r.status])).toEqual([
      ['a', 200],
      ['b', 200],
    ])
    expect(results[0]?.body).toEqual({ value: ['/lists/1/items?%24select=name'] })
  })

  it('rejects more than 20 requests, duplicate ids and paths that leave the base URL', async () => {
    const { http: c } = client()
    await expect(c.getBatch(gets(21))).rejects.toThrow(RangeError)
    await expect(
      c.getBatch([
        { id: '1', path: '/a' },
        { id: '1', path: '/b' },
      ]),
    ).rejects.toThrow(RangeError)
    await expect(c.getBatch([{ id: '1', path: '/../../other/x' }])).rejects.toMatchObject({
      kind: 'permanent',
      message: 'Invalid request URL',
    })
  })

  it('returns other sub-statuses to the caller', async () => {
    batchServer((sub) => (sub.id === '1' ? { status: 404, body: { error: {} } } : { status: 200 }))
    const { http: c } = client()
    const results = await c.getBatch(gets(3))
    expect(results.map((r) => r.status)).toEqual([200, 404, 200])
  })

  it('retries the whole batch on a 503 like a read (idempotent POST)', async () => {
    let calls = 0
    server.use(
      http.post(batchUrl, () => {
        calls++
        return calls === 1
          ? HttpResponse.json({}, { status: 503 })
          : HttpResponse.json({ responses: [{ id: '0', status: 200, body: {} }] })
      }),
    )
    const { http: c, sleeps } = client()
    await expect(c.getBatch(gets(1))).resolves.toHaveLength(1)
    expect(calls).toBe(2)
    expect(sleeps).toHaveLength(1)
  })

  it('throws auth on a 401 envelope', async () => {
    server.use(http.post(batchUrl, () => HttpResponse.json({}, { status: 401 })))
    await expect(client().http.getBatch(gets(1))).rejects.toMatchObject({ kind: 'auth' })
  })

  it('resends only the throttled sub-requests after Retry-After (spec: two of twenty throttled)', async () => {
    const bodies = batchServer((sub, round) =>
      round === 1 && (sub.id === '3' || sub.id === '7')
        ? { status: 429, headers: { 'Retry-After': '3' }, body: { error: {} } }
        : { status: 200, body: { id: sub.id } },
    )
    const { http: c, sleeps, waits } = client()
    const results = await c.getBatch(gets(20))
    expect(bodies).toHaveLength(2)
    expect(bodies[1]?.requests.map((r) => r.id)).toEqual(['3', '7'])
    expect(sleeps).toEqual([3000])
    expect(waits).toMatchObject([{ reason: 'throttled', delayMs: 3000 }])
    expect(results.map((r) => r.status)).toEqual(Array(20).fill(200))
    expect(results[7]?.body).toEqual({ id: '7' })
  })

  it('throws throttled when the throttle budget is used up', async () => {
    batchServer(() => ({ status: 429, headers: { 'retry-after': '40' } }))
    const { http: c } = client()
    await expect(c.getBatch(gets(2))).rejects.toMatchObject({ kind: 'throttled' })
  })

  it('cannot loop forever on Retry-After: 0 (backoff fills the budget)', async () => {
    const bodies = batchServer(() => ({ status: 429, headers: { 'Retry-After': '0' } }))
    const { http: c, sleeps } = client()
    await expect(c.getBatch(gets(1))).rejects.toMatchObject({ kind: 'throttled' })
    expect(sleeps.every((ms) => ms > 0)).toBe(true)
    expect(bodies.length).toBeLessThan(15)
  })

  it('fails with a permanent error on a malformed envelope, without its content', async () => {
    server.use(http.post(batchUrl, () => HttpResponse.json({ nope: 'SECRET-BODY' })))
    const error = await client()
      .http.getBatch(gets(1))
      .catch((e: unknown) => e)
    expect(error).toMatchObject({ kind: 'permanent' })
    expect(String((error as Error).message)).not.toContain('SECRET')
  })
})
