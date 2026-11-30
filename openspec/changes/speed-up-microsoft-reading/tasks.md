# Tasks

Decisions are in `design.md`; requirements in
`specs/microsoft-todo-source/spec.md`.

## 1. Baseline

- [x] 1.1 Add a request-counting Graph fake for reader tests (MSW, like `reader.test.ts`) with three modes: combined expand accepted, only `checklistItems` expand accepted, no expand accepted; verify a test that records today's request counts for a 100-task list in each mode (expected ~1, ~201, ~201) so later tasks can show the drop

## 2. Expand ladder

- [x] 2.1 Add the `$expand=checklistItems` step to `readTasks`; verify the "links cannot be expanded" mode now makes 0 checklist requests and that the existing reader tests still pass

## 3. Batch reads in the HTTP client

- [x] 3.1 Write the ADR "Graph JSON batching for reads" (amends 0011: retry by idempotency, not by method) and add it to `docs/adr/README.md`; verify links
- [x] 3.2 Give `send` an explicit idempotent flag and keep existing write behaviour; verify all `http-client.test.ts` tests pass unchanged
- [x] 3.3 Add `getBatch` (≤ 20 GET sub-requests, `POST /$batch`, path and origin checks, Valibot-parsed response) to `HttpClient` and `ReadOnlyHttp`; verify tests: body has only GET methods, a path that escapes the origin is rejected, more than 20 is rejected, envelope 503 is retried, envelope 401 throws `auth`
- [x] 3.4 Resend only throttled sub-responses after `Retry-After` within the throttle budget, calling `onWait`; verify tests for "2 of 20 throttled" (only 2 resent, wait ≥ Retry-After) and budget exhaustion (throws `throttled`)

## 4. Batched reader

- [x] 4.1 Read per-task details through `getBatch` in chunks of 20, reassembled in page order; 404 skips the task, attachments `$select` 400 falls back, sub-response `@odata.nextLink` is followed; verify the baseline test now shows ≤ 5 batches (links only) and ≤ 10 batches (no expand), and that a reader test comparing batched and sequential results on the same fixtures gives identical `SourceTask[]`
- [x] 4.2 Fall back to single GETs when the `$batch` envelope answers 400 or 404; verify a test with batching disabled in the fake that still reads every task
- [x] 4.3 Add the weighted concurrency gate (capacity 4, batch = 4) around every reader request; verify a test that runs `readTasks` for 3 lists at once against a fake that tracks in-flight requests and never sees more than 4 slots in use

## 5. Parallel export

- [x] 5.1 Read up to 3 lists at a time in `runExport`, keep list order, stop picking lists after the first failure, progress as `{ done, total }`; verify engine tests with `FakeSourceReader`: order kept, failure names the list, progress reaches total, and with a gated fake that 3 lists run at once
- [x] 5.2 Show "Reading lists: {done} of {total}…" in `ExportStatus` (`strings.ts`); verify the component test and the in-place export tests in `ChooseLists.test.tsx` pass

## 6. Integration check

- [x] 6.1 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm smoke` and `pnpm openspec validate --all --strict`; run the `architecture-reviewer` and `privacy-reviewer` subagents on the diff and fix blocking findings
- [ ] 6.2 Manual check with a real account (by the owner): time a CSV export of the same lists before and after, and confirm the files are identical apart from the export timestamp; record both times in the PR

## Workflow follow-up

- Archive with `openspec archive speed-up-microsoft-reading` after merge, after `add-todo-to-google-tasks-migration` is archived (it creates the `microsoft-todo-source` spec this change adds to).
