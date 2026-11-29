# Tasks

## 1. Core models and mapping (pure TypeScript)

- [ ] 1.1 Define provider-neutral models in `src/core/models.ts` (`SourceList`, `SourceTask`, `ChecklistItem`, `TargetTask`, `LossNote`, `MappingOptions`); verify `pnpm typecheck` passes
- [ ] 1.2 Implement `htmlToText` (paragraphs, line breaks, lists, entities); verify unit tests cover nested lists, `<br>`, entities and plain-text bodies
- [ ] 1.3 Implement `toGoogleDueDate` with a Windows→IANA zone table; verify tests for dates near midnight in several zones and a browser zone different from the task's
- [ ] 1.4 Implement `recurrenceToText` for daily, weekly (with days), monthly, yearly and intervals; verify tests for each pattern
- [ ] 1.5 Implement `mapTask` (title, notes, status, completion, due, checklist as subtasks or text, metadata block, length limits, losses); verify table-driven tests for every scenario in `specs/migration-mapping`
- [ ] 1.6 Implement list mapping (default list, flagged-email default exclusion, name conflicts); verify unit tests

## 2. Microsoft provider (read-only)

- [ ] 2.1 Add `@azure/msal-browser` and `@azure/msal-react`, MSAL config (authority `common`, sessionStorage, popup, `Tasks.Read`), `VITE_MS_CLIENT_ID` in `.env.example`; verify sign-in works against a test Azure app registration
- [ ] 2.2 Add Microsoft origins to `csp.config.ts`; verify the built `index.html` policy contains exactly the documented origins
- [ ] 2.3 Implement Graph HTTP helper (auth header, paging, `Retry-After`, backoff, GET-only guard); verify MSW tests for paging, 429 and 5xx
- [ ] 2.4 Implement `SourceReader` (lists, tasks with expanded checklist and linked resources, per-task fallback, attachment names); verify MSW tests with recorded fixtures including a list > 100 tasks
- [ ] 2.5 Map auth errors (cancelled, consent declined, admin consent required) to user messages; verify unit tests

## 3. Google provider

- [ ] 3.1 Load GIS script, implement token client (memory-only token, expiry tracking, re-auth, revoke), `VITE_GOOGLE_CLIENT_ID` in `.env.example`; verify sign-in and revoke against a test Google OAuth client
- [ ] 3.2 Add Google origins to `csp.config.ts`; verify the built policy and that sign-in works under the CSP
- [ ] 3.3 Implement Tasks HTTP helper (pacing, backoff on 429/403 rate limit/5xx, `needs-reauth` on 401); verify MSW tests
- [ ] 3.4 Implement `TargetWriter` (list lists, create list, create task with `parent` and `previous`); verify MSW tests assert order and parent parameters

## 4. Engine and journal

- [ ] 4.1 Implement `plan()` producing ordered operations with stable keys; verify tests for selection, completed-task exclusion and merge targets
- [ ] 4.2 Implement the `localStorage` journal storing only key→ID; verify tests that no title or notes text is ever written to storage
- [ ] 4.3 Implement `run()` with progress events, pause/resume/cancel, reauth pause and retry-failed; verify tests with in-memory fakes, including interruption at 40/100 and resume creating exactly 60
- [ ] 4.4 Implement lost-response duplicate check by fingerprint; verify a test where the fake writer drops a response after creating the task

## 5. Wizard UI

- [ ] 5.1 Connect Microsoft step (account chip, disconnect, error alerts); verify component tests with mocked MSAL
- [ ] 5.2 Choose lists step (select all, per-list checkboxes with counts and badges, include-completed toggle); verify component tests
- [ ] 5.3 Connect Google step; verify component tests with mocked token client
- [ ] 5.4 Review step (per-list target, conflicts with merge/new choice, loss totals, options for subtasks and metadata, estimated requests); verify the start button is the only path to the first write
- [ ] 5.5 Migrate step (progress bar, counters, current list, pause/resume/cancel, `beforeunload` warning, reauth prompt); verify component tests driven by fake engine events
- [ ] 5.6 Report step (created/skipped/failed/losses, retry failed, download JSON, forget previous migrations); verify the download makes no network request

## 6. Docs and integration

- [ ] 6.1 Write `docs/self-hosting.md` (Azure SPA registration, Google OAuth client, JS origins, env vars); verify by following it on a clean fork
- [ ] 6.2 Update README with feature list, what is and is not migrated (mapping table), and privacy section; verify links work
- [ ] 6.3 Manual end-to-end run with a personal Microsoft account and a test Google account (≥ 3 lists, checklist items, recurring, completed, HTML body); record results in the PR description

## Workflow follow-up

- Archive with `openspec archive add-todo-to-google-tasks-migration` after merge.
- Propose follow-up changes: JSON backup export of Microsoft To Do, i18n (ru/en), Playwright e2e with mocked providers.
