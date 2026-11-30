# Proposal

## Why

Exporting about 100 tasks takes long enough that users notice and wonder
whether Relist is stuck. Reading is strictly sequential, and in its fallback
path it is also chatty:

- `runExport` reads the selected lists one after another
  (`src/core/engine/export.ts`), and the migration session does the same.
- `GraphReader.readTasks` first asks for tasks with
  `$expand=checklistItems,linkedResources`. When Graph answers 400 (which
  the code already expects for some accounts), it drops `$expand`
  completely. Then **every task costs two more requests** (checklist items,
  linked resources), plus one more per task with attachments, all awaited
  one by one (`src/providers/microsoft/reader.ts`).

For 100 tasks that is 200+ sequential round trips of 150–300 ms each, so
tens of seconds. Graph offers two standard ways out: JSON batching (up to 20
requests in one call) and a little parallelism (Outlook-backed APIs allow 4
concurrent requests per mailbox).

The user's own export could not be measured: the trace was lost when the
page reloaded. So this change states the request budget as a requirement
and checks it with tests that simulate each server behavior. It does not
rely on one measurement.

## What Changes

- **Expand ladder.** Try `$expand=checklistItems,linkedResources`, then
  `$expand=checklistItems` alone, then no `$expand`. Losing only the links
  expansion no longer brings back the per-task checklist requests.
- **Batched per-task reads.** Whatever still has to be read per task
  (checklist items, linked resources, attachment names) is sent through
  Graph JSON batching: `POST /v1.0/$batch` with up to 20 GET sub-requests.
  The calls are no longer one per task.
- **Bounded parallelism.** The export reads up to 3 lists at the same time.
  The Microsoft reader caps the requests it has in flight so that Relist
  never exceeds Graph's 4 concurrent requests per mailbox. A batch counts
  as 4, because Graph runs up to 4 of its sub-requests at once.
- **Per-sub-request throttling.** A 429 inside a batch response is retried
  after its `Retry-After`, and only the throttled sub-requests are resent.
  The existing "waiting" notice and retry limits apply as they do today.
- **Same results.** Tasks, their order and every field stay exactly as
  sequential reading produces them; a task deleted mid-read is still skipped.
- **Progress** during export says how many lists are done ("Reading lists:
  3 of 10"), because several lists can now be read at once.

Out of scope:

- Delta queries or caching between exports (each export reads fresh data).
- Reusing the counts from the list screen to skip reads.
- Speeding up Google writes (the migration's write side stays sequential,
  ADR 0008).
- Raising parallelism above Graph's per-mailbox limit.

Privacy impact:

- **Data read:** unchanged — the same task data, for the selected lists only.
- **New network destinations:** none. `$batch` is on
  `https://graph.microsoft.com`, which is already allowed. It is a POST, but
  it carries only GET sub-requests to To Do read endpoints, so nothing in
  Microsoft To Do can change. The `Tasks.Read` scope enforces that on the
  server side as well.
- **New storage:** none.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `microsoft-todo-source`: adds requirements on how reading is done: a
  bounded request budget, batching, a concurrency limit, and throttling
  inside batches. The capability is still in flight in
  `add-todo-to-google-tasks-migration` (not yet in `openspec/specs/`). This
  delta adds to it and does not rewrite its requirements.

## Impact

- `src/providers/http/http-client.ts`: a read-only batch call (`getBatch`)
  whose sub-requests can only be GET. It is retried like a read, not like a
  write (ADR 0011).
- `src/providers/microsoft/reader.ts` and a new `gate.ts`: expand ladder,
  batched details, in-flight limit. The Valibot schema for batch responses
  lives in `http-client.ts`, next to the Google error schema.
- `src/core/engine/export.ts`: up to 3 lists in parallel, list order kept
  in the file, new progress shape. `src/app/export/ExportStatus.tsx`, and
  `strings.ts` for the progress text.
- New ADR: Graph JSON batching for reads (POST used for reads).
- No new dependencies, no CSP change.
