# Proposal

## Why

Microsoft To Do has no export to Google Tasks, and existing migration services
require handing your tasks and account access to a third-party server. Relist
does the migration entirely in the browser: the user signs in to both
accounts, reviews what will be copied, and the browser talks to both APIs
directly.

## What Changes

- Sign in to Microsoft (personal and work/school accounts) with read-only
  access and read all To Do lists, tasks and checklist items.
- Sign in to Google and create task lists and tasks in Google Tasks.
- Define how every Microsoft To Do field maps to Google Tasks, including what
  is preserved as text in notes and what is dropped, and show this to the
  user before anything is written.
- A step-by-step wizard: connect Microsoft → choose lists → connect Google →
  review → migrate with live progress → report.
- Safe re-runs: a migration interrupted halfway can be resumed without
  creating duplicates.
- Add Microsoft and Google identity and API origins to the CSP allowlist.

Out of scope:

- Two-way or continuous sync; Relist is a one-shot copy.
- Migrating in the other direction (Google → Microsoft) or to other services.
- Attachments (file content) and recurring-task schedules as real recurrence
  (Google Tasks API has no recurrence); they are summarized in notes instead.
- Modifying or deleting anything in Microsoft To Do.
- Exporting a JSON backup of Microsoft To Do (good follow-up change).
- Internationalization of the UI.

Privacy impact:

- **New data read**: the user's Microsoft To Do lists, tasks, checklist items
  and linked-resource URLs; the user's display name/email from the ID tokens
  of both providers (shown in the UI only).
- **New network destinations**: `login.microsoftonline.com`,
  `graph.microsoft.com`, `accounts.google.com`, `oauth2.googleapis.com`
  (token revocation on Disconnect), `openidconnect.googleapis.com` (Google
  email and account id, once after sign-in), `tasks.googleapis.com`.
- **New storage**: OAuth tokens in memory/sessionStorage for the session
  only; a resume journal in `localStorage` that contains only opaque source
  and target IDs (no titles, notes or other content), clearable by the user.

## Capabilities

### New Capabilities

- `microsoft-todo-source`: signing in to Microsoft with read-only consent and
  reading lists, tasks and checklist items completely (paging, throttling).
- `google-tasks-target`: signing in to Google and creating task lists and
  tasks, including subtasks and order, within API limits.
- `migration-mapping`: the rules that convert a Microsoft To Do task into a
  Google Tasks task, and how lossy conversions are reported.
- `migration-run`: the user-facing flow — list selection, review, execution,
  progress, resume without duplicates, and the final report.

### Modified Capabilities

None. (CSP allowlist additions are permitted by `client-only-runtime`, which
is introduced by `scaffold-web-app`.)

## Impact

- Depends on `scaffold-web-app` being applied first.
- New code, placed per `docs/architecture.md`: `src/core/domain/` (models,
  mapping, errors), `src/core/ports.ts`, `src/core/engine/` (plan, state
  machine, session, journal), `src/providers/{http,microsoft,google,storage}/`,
  `src/app/composition.ts` and wizard steps in `src/app/wizard/`.
- New dependencies: `@azure/msal-browser`, `valibot`
  (runtime validation of API responses, ADR 0004), `html-to-text`,
  `@date-fns/tz`, `@noble/hashes` (ADR 0012); dev: `msw` for adapter
  tests. Google Identity Services is loaded as a script from
  `accounts.google.com`.
- External setup: an Azure app registration (SPA platform) and a Google Cloud
  OAuth client (Web application) for the hosted instance; self-hosters create
  their own and pass IDs via `VITE_MS_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`.
- Google's Tasks scope is "sensitive": the public hosted instance needs
  Google OAuth app verification to remove the "unverified app" warning and
  the 100-test-user cap.
