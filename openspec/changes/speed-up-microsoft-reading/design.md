# Design

## Context

See proposal.md for why. Today:

- `HttpClient` (`src/providers/http/http-client.ts`) sends one request at a
  time per call, retries GETs on transient errors and 429 (honouring
  `Retry-After`, with a throttle budget), and keeps writes safe per ADR 0011.
  `ReadOnlyHttp = Pick<HttpClient, 'get' | 'getUrl'>`, so the Microsoft
  reader cannot even compile a write.
- `GraphReader.collect` tries a list of queries for the first page and moves
  on when Graph answers 400. `readTasks` uses
  `[$top+$expand(both), $top, {}]` and then calls `details()` per task,
  awaited in a loop.
- `runExport` and the migration `Session` both call `readTasks` list by
  list. `Discovery` already counts 2 lists at a time.

## Goals / Non-Goals

**Goals:**

- Cut the number of round trips for the slow path from about 2 per task to
  about 1 per 20 tasks, and avoid the slow path where Graph allows it.
- Stay within Graph's per-mailbox concurrency so that batching doesn't just
  trade round trips for 429s.
- Keep the `SourceReader` port unchanged, so the engine, the fakes and the
  migration session keep working without changes.

**Non-Goals:**

- A generic request scheduler for Google; this is Microsoft-only.
- Measuring in production (no telemetry, by design).

## Decisions

### 1. Expand ladder in `readTasks`

First-page queries become:

1. `$top=100&$expand=checklistItems,linkedResources`
2. `$top=100&$expand=checklistItems`
3. `$top=100`
4. no query

`collect` already walks such a list on 400, so this is a data change. After
a successful step, `details()` reads only what the page did not include, as
it does today (`dto.checklistItems` / `dto.linkedResources` present or not).
*Alternative:* remember per session which step worked to save the failing
requests on later lists. It is a nice extra but not needed: it saves at most
2 cheap 400s per list. It could be added later without changing the specs.

### 2. `getBatch` on the HTTP client

```ts
interface BatchGet { id: string; path: string }          // path relative to baseUrl
type BatchResult = { id: string; status: number; body: unknown }
getBatch(requests: readonly BatchGet[]): Promise<BatchResult[]>   // ≤ 20
```

- It sends `POST {baseUrl}/$batch` with
  `{ requests: [{ id, method: 'GET', url }] }`. The method is hard-coded and
  each `path` goes through the same `path\`…\`` / origin checks as `get`.
  `ReadOnlyHttp` becomes `Pick<HttpClient, 'get' | 'getUrl' | 'getBatch'>`:
  the reader still cannot express a write.
- **Envelope** failures (network, 5xx, 429 on the whole batch, 401) go
  through the existing `send` loop and are treated as a read (retryable),
  even though the method is POST. `send` gets an explicit `idempotent` flag
  instead of inferring "write" from `method !== 'GET'`.
- **Sub-responses**: the client returns them all. Throttled ones (429, or
  503 with `Retry-After`) are collected, the client waits for the largest
  `Retry-After` (falling back to the backoff), calls `onWait`, and resends
  only those. The wait counts against the same `throttleBudgetMs` as
  single requests; a missing or zero `Retry-After` uses the backoff, so
  the budget always runs out. When it is used up, the client throws
  `throttled`, as a single GET would. Other statuses are returned to the
  caller unchanged.
- The batch response body is parsed with Valibot (ADR 0004) in the HTTP
  layer: `{ responses: [{ id, status, headers?, body? }] }`.

*Alternative:* plain parallel GETs (4 at a time) without batching. Simpler,
but 100 tasks still means 50 rounds of 4 requests against Graph, compared
with 10 batches. Batching is the documented Graph way to cut round trips,
and it needs no dependency.

### 3. Batched `details()` in the reader

`readTasks` collects every task's missing pieces as sub-requests
(`…/tasks/{id}/checklistItems`, `…/linkedResources`,
`…/attachments?$select=name`). They are chunked by 20 and sent with
`getBatch`. Then:

- 200: parse with the existing item schemas. If a sub-response has
  `@odata.nextLink` (more than one page of checklist items), follow it with
  `getUrl` as today.
- 404 on any piece of a task: skip that task (same as today).
- 400 on `attachments?$select=name`: retry that one without `$select` in the
  next batch (same fallback as today).
- Anything else becomes a `ProviderError` through the existing error mapping,
  so a failed list is still reported by name.

Results are reassembled by task index, so the order is the page order.

### 4. Concurrency gate in the Microsoft reader

The reader gets a small weighted semaphore. The capacity is 4, a single
request takes 1 slot and a batch takes 4 slots, which matches Graph's
behaviour of running up to 4 sub-requests of a batch in parallel. All
reader calls (`readLists`, `countTasks`, `readTasks`, pages, batches) go
through it, so `Discovery`'s 2 workers and the export's 3 workers can never
exceed the mailbox limit together. It is about 25 lines of project logic
(waiting queue plus counter). No package is needed for this (ADR 0012: it
is not a general problem worth a dependency, and `p-limit` has no weights).

### 5. Parallel lists in `runExport`

`runExport` reads up to 3 lists at a time with a worker pool (the pattern
`Discovery` uses). Results go into an array by list index, so the file
keeps the user's list order. Progress becomes
`{ done, total }` with `done` counting finished lists; `currentList` is
dropped because several lists run at once. `ExportStatus` shows
"Reading lists: {done} of {total}…". The first failing list still aborts
the export with `ExportReadError` naming it; other workers stop picking
new lists.

The migration `Session` keeps reading list by list (ADR 0008, sequential
run). It still benefits from decisions 1 to 3.

### 6. ADR

A new ADR, "Graph JSON batching for reads", records that a POST to `$batch`
with GET-only sub-requests counts as a read for retries and for the
read-only guarantee. It amends ADR 0011 (retry rules by idempotency, not by
HTTP method) without editing it.

### External API endpoints and OAuth scopes

- `GET https://graph.microsoft.com/v1.0/me/todo/lists` (unchanged)
- `GET …/me/todo/lists/{id}/tasks` with `$top`, `$expand`, `$select` (new
  `$expand=checklistItems` step)
- `GET …/tasks/{id}/checklistItems`, `…/linkedResources`,
  `…/attachments?$select=name` (unchanged, now usually inside batches)
- **New:** `POST https://graph.microsoft.com/v1.0/$batch`, with GET
  sub-requests only, to the endpoints above
- Scope: `Tasks.Read` (unchanged). No new origin, CSP unchanged.

## Risks / Trade-offs

- [Graph may reject `$batch` for To Do on some accounts] → if the envelope
  answers 400 or 404, the reader falls back to single GETs, made 4 at a time
  through the gate. A test covers this.
- [Batches hit MailboxConcurrency 429s] → a batch takes all 4 slots, so
  nothing else runs beside it, and throttled sub-requests are resent
  after `Retry-After`.
- [More complex HTTP client] → `getBatch` is tested in isolation (envelope
  retry, partial 429, budget exhaustion, origin checks), as the client is
  today.
- [The real speed-up is not measured on the user's account] → task 6.2 asks
  for a timed before/after export on a real account. The request-count
  tests guarantee the budget regardless.

## Migration Plan

Code only, no stored data. Rollback is reverting the commits.
