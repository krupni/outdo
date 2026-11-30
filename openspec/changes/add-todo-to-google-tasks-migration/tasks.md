# Tasks

Layers and folders follow `docs/architecture.md`. Groups 1–3 need no OAuth
credentials; groups 4–5 need test Azure and Google OAuth clients.

## 1. Domain: models and mapping (`src/core/domain`)

- [x] 1.1 Define domain models in `models.ts` (`SourceList`, `SourceTask`, `ChecklistItem`, `ZonedDateTime`, `Recurrence`, `TargetTask`, `TargetSubtask`, `ListTarget`, `TargetListRef`, `LossNote`, `MappedTask`, `MappingOptions`) and `ProviderError` with `kind` in `errors.ts`; verify `pnpm typecheck` passes
- [x] 1.2 Implement `htmlToText` (paragraphs, line breaks, lists, entities); verify unit tests cover nested lists, `<br>`, entities and plain-text bodies
- [x] 1.3 Implement `toGoogleDueDate` with a Windows→IANA zone table; verify tests for dates near midnight in several zones and a browser zone different from the task's
- [x] 1.4 Implement `recurrenceToText` for daily, weekly (with days), monthly, yearly and intervals; verify tests for each pattern
- [x] 1.5 Implement `mapTask` (title, notes, status, completion, due, checklist as subtasks or text, metadata block, length limits, losses); verify table-driven tests for every scenario in `specs/migration-mapping`
- [x] 1.6 Implement list mapping (default list, flagged-email default exclusion, name conflicts); verify unit tests

## 2. Ports and engine (`src/core/ports.ts`, `src/core/engine`)

- [x] 2.1 Declare ports `SourceReader`, `TargetWriter`, `JournalStore`, `AuthProvider`, `Clock` and in-memory fakes for tests; verify `pnpm typecheck` and `pnpm lint` (layer rules) pass
- [x] 2.2 Implement `plan()` producing ordered operations with stable keys, validating `MappingOptions.timeZone` and flagging selected source lists that share a name; verify tests for selection, completed-task exclusion, merge targets, duplicate names and loss totals
- [x] 2.3 Implement the state machine (`transition(state, event)`) for idle, reading, ready, running, paused, needsReauth, done, cancelled, failed; verify a test for every allowed transition and that illegal events are rejected
- [x] 2.4 Implement `journal.ts` (operation-key hashing, exactly-once check); verify tests that no title or notes text is ever passed to `JournalStore`
- [x] 2.5 Implement `session.ts` (`run`, `pause`, `resume`, `cancel`, `retryFailed`, `subscribe`/`getSnapshot`, reauth pause, error-kind handling); verify tests with fakes, including interruption at 40/100 and a resume creating exactly 60
- [x] 2.6 Implement lost-response duplicate check by fingerprint; verify a test where the fake writer drops a response after creating the task

## 3. Shared adapters (`src/providers/http`, `src/providers/storage`)

- [x] 3.1 Add `msw` (dev); implement `http-client.ts` with a `TokenSource` (token injection; tokens never in errors), backoff with jitter and `Retry-After`; reads retry 429/5xx/network, writes retry only 429/403 `rateLimitExceeded` and throw ambiguous failures at once as `transient` (ADR 0011); map errors to `ProviderError` kinds with messages free of bodies, URLs and tokens; verify MSW tests for 401, 403 rate limit, 429 with `Retry-After`, 5xx on read vs write, and network errors
- [x] 3.2 Implement `local-storage-journal.ts` (`JournalStore`, clear all); verify tests that only key→ID pairs are stored

## 4. Microsoft adapter (read-only, `src/providers/microsoft`)

- [x] 4.1 Add `@azure/msal-browser` (MSAL 5, no msal-react); implement `auth.ts` (authority `common`, sessionStorage, popup through the `redirect.html` bridge, `Tasks.Read`) as an `AuthProvider` plus a `TokenSource` for the HTTP client, `VITE_MS_CLIENT_ID` in `.env.example`; verify unit tests and a live sign-in against a test Azure app registration
- [x] 4.2 Add Microsoft origins to `csp.config.ts`; verify the built policy contains exactly the documented origins and `pnpm smoke` passes
- [x] 4.3 Write Valibot schemas in `dto.ts` for lists, tasks (including `startDateTime`, checklist items and linked resources) and attachments; verify tests that a malformed response fails with a field-level error
- [x] 4.4 Implement `reader.ts` (`SourceReader`: paging, expanded checklist, per-task fallback, attachment names, GET-only); verify MSW tests with fixtures built from the Graph reference shapes (no real data; real responses get checked in the manual run, 7.3), including a list > 100 tasks
- [x] 4.5 Map auth errors (cancelled, consent declined, admin consent required) to user-facing messages; verify unit tests

## 5. Google adapter (`src/providers/google`)

- [ ] 5.1 Load GIS, implement `auth.ts` (memory-only token, expiry tracking, re-auth, revoke) as an `AuthProvider` plus a `TokenSource` for the HTTP client, `VITE_GOOGLE_CLIENT_ID` in `.env.example`; verify sign-in and revoke against a test Google OAuth client
- [ ] 5.2 Add Google origins to `csp.config.ts`; verify the built policy and that sign-in works under the CSP
- [x] 5.3 Write Valibot schemas in `dto.ts` for task lists and tasks; verify malformed-response tests
- [x] 5.4 Implement `writer.ts` (`TargetWriter`: list lists, create list, create task with `parent` and `previous`, pacing); verify MSW tests assert order and parent parameters

## 6. Wizard UI (`src/app`)

- [x] 6.1 Add `Discovery` (source lists with cheap task counts via `SourceReader.countTasks`, two lists at a time, per-list read errors with retry; full task reads only for selected lists in `load()`), `composition.ts` wiring the Microsoft adapters, and `wizard/useStore.ts` (`useSyncExternalStore`); verify engine tests for discovery (`discovery.test.ts`) and the hook through the list-selection component tests
- [x] 6.8 Surface the HTTP clients' retry/wait observer (`onWait`) in the UI: a "Microsoft asks us to wait…" / "Google asks us to wait…" notice during list counting, export and migration (spec: microsoft-todo-source "Throttled by the server"); wire the Google adapters in `composition.ts` (`authOnly(google)`, token to the Tasks HTTP client only); verify component tests with a fake wait event and a composition test
- [x] 6.2 Connect Microsoft step (account chip, disconnect, error alerts) — delivered by `redesign-start-and-destination` as the start page (connect, sign-in errors) and the account bar on the lists screen; verify `StartPage.test.tsx`, `useMicrosoftSignIn.test.ts` and the disconnect tests in `ChooseLists.test.tsx` / `Wizard.test.tsx`
- [x] 6.3 Choose lists step (select all, per-list checkboxes with counts and badges, include-completed toggle); verify component tests
- [x] 6.4 Connect Google step (first of the Google steps after "Continue to Google Tasks"; replaces the `ConnectGoogle` placeholder); verify component tests with a fake `AuthProvider`
- [x] 6.5 Review step (per-list target, conflicts with merge/new choice, loss totals, subtask and metadata options, estimated requests); verify the start button is the only path to the first write
- [x] 6.6 Migrate step (progress bar, counters, current list, pause/resume/cancel, `beforeunload` warning, reauth prompt); verify component tests driven by fake session snapshots
- [x] 6.7 Report step (created/skipped/failed/losses, retry failed, download JSON, forget previous migrations); verify the download makes no network request

## 7. Docs and integration

- [ ] 7.1 Write `docs/self-hosting.md` (Azure SPA registration, Google OAuth client, JS origins, env vars); verify by following it on a clean fork
- [x] 7.2 Update README (feature list, mapping table, privacy section); verify links work
- [ ] 7.3 Manual end-to-end run with a personal Microsoft account and a test Google account (≥ 3 lists, checklist items, recurring, completed, HTML body); record results in the PR description

## Workflow follow-up

- Archive with `openspec archive add-todo-to-google-tasks-migration` after merge.
- Propose follow-up changes: i18n (ru/en), Playwright e2e with mocked providers. (JSON backup export was done in `add-todo-export`.)
