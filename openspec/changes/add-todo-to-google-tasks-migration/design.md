# Design

## Context

Builds on `scaffold-web-app` (Vite + React SPA, CSP allowlist in
`csp.config.ts`, `src/core` and `src/providers` free of React). Motivation is
in proposal.md; behavior is in the four spec deltas.

## Goals / Non-Goals

**Goals:**

- Migration engine that is pure TypeScript, deterministic, and fully
  unit-testable with recorded API fixtures.
- Exactly-once creation per source item across retries, pauses and reloads.
- No content ever persisted by OutDo itself.

**Non-Goals:**

- Parallel writes for speed. Typical accounts have hundreds to a few thousand
  tasks; sequential writes with pacing finish in minutes and are far easier
  to make exactly-once.
- Background execution when the tab is closed (no service worker in v1).

## External endpoints and OAuth scopes

| Provider | Purpose | Endpoint | Scope |
|---|---|---|---|
| Microsoft identity | Sign-in (popup, auth code + PKCE) | `https://login.microsoftonline.com/common/oauth2/v2.0/{authorize,token}` | `openid`, `profile`, `offline_access` (implicit in MSAL) |
| Microsoft Graph | List task lists | `GET https://graph.microsoft.com/v1.0/me/todo/lists` | `Tasks.Read` |
| Microsoft Graph | Count tasks for the selection step (ids and statuses only) | `GET /v1.0/me/todo/lists/{listId}/tasks?$top=100&$select=id,status` | `Tasks.Read` |
| Microsoft Graph | List tasks (paged via `@odata.nextLink`) | `GET /v1.0/me/todo/lists/{listId}/tasks?$top=100&$expand=checklistItems,linkedResources` | `Tasks.Read` |
| Microsoft Graph | Checklist fallback | `GET /v1.0/me/todo/lists/{listId}/tasks/{taskId}/checklistItems` | `Tasks.Read` |
| Microsoft Graph | Linked resources fallback | `GET /v1.0/me/todo/lists/{listId}/tasks/{taskId}/linkedResources` | `Tasks.Read` |
| Microsoft Graph | Attachment names | `GET /v1.0/me/todo/lists/{listId}/tasks/{taskId}/attachments?$select=name` (only when `hasAttachments`) | `Tasks.Read` |
| Google identity | Token client script | `https://accounts.google.com/gsi/client` | — |
| Google identity | Token popup | `https://accounts.google.com/gsi/*`, `https://accounts.google.com/o/oauth2/*` | `openid`, `email`, `https://www.googleapis.com/auth/tasks` |
| Google identity | Revoke on Disconnect (GIS `revoke()`, checked in its source) | `POST https://oauth2.googleapis.com/revoke` | — |
| Google identity | Account email and stable id (`sub`), once after sign-in | `GET https://openidconnect.googleapis.com/v1/userinfo` | `openid`, `email` |
| Google Tasks | List/create task lists | `GET/POST https://tasks.googleapis.com/tasks/v1/users/@me/lists` | `https://www.googleapis.com/auth/tasks` |
| Google Tasks | Create task / subtask | `POST https://tasks.googleapis.com/tasks/v1/lists/{tasklist}/tasks?parent=&previous=` | same |

CSP additions: `connect-src` → `login.microsoftonline.com`,
`graph.microsoft.com`, `accounts.google.com`, `oauth2.googleapis.com`,
`openidconnect.googleapis.com`, `tasks.googleapis.com`;
`script-src` and `frame-src` → `accounts.google.com`; `frame-src` →
`login.microsoftonline.com` (MSAL silent iframe).

## Decisions

### Microsoft auth: MSAL.js with popup, sessionStorage cache

_Implementation note (MSAL 5):_ popup sign-in goes through a redirect
bridge page, `redirect.html`, which calls `broadcastResponseToMainFrame()`;
the registered SPA redirect URI is `<origin><base>redirect.html`. Only
`@azure/msal-browser` is used: `@azure/msal-react` would let UI components
reach MSAL directly, bypassing the `AuthProvider` port (ADR 0003).

`@azure/msal-browser` + `@azure/msal-react`, authority `common` so both
personal and work accounts work. Popup instead of redirect so in-memory wizard
state survives sign-in. `cacheLocation: "sessionStorage"` — tokens vanish
when the tab closes. Only `Tasks.Read` is requested; the account name comes
from the ID token, so `User.Read` is not needed.

*Alternative*: hand-rolled PKCE. Rejected — MSAL handles refresh, tenant
quirks and consent errors that we would get wrong.

### Google auth: Google Identity Services token model

Google's "Web application" OAuth clients require a client secret for the
authorization-code exchange, which a static app cannot keep. The GIS token
model (`google.accounts.oauth2.initTokenClient`) returns a short-lived access
token in a popup with no secret and no refresh token. Token kept in memory
only. On expiry (≈1 h) the engine pauses with a `needs-reauth` state and the
UI calls `requestAccessToken({ prompt: "" })` to continue.

*Cost*: loading Google's script from `accounts.google.com` — the one
third-party script, explicitly allowed by `client-only-runtime`.

**Loading the script** (implementation note): the first page load must
make same-origin requests only (spec: client-only-runtime), but a popup must
open right on the user's click. `AuthProvider` therefore has an optional
`prepare()`, which loads GIS; the Connect Google step calls it when it
opens and enables its button once the script is ready.

**Account identity** (decided during implementation): the token model
returns no ID token, but the UI must show the Google email and operation
keys need a stable Google account id. The token client also asks for the
non-sensitive `openid email` scopes, and right after sign-in the adapter
reads `GET https://openidconnect.googleapis.com/v1/userinfo` once, keeping
`sub` (account id) and `email` (label) in memory. *Alternatives*: Sign In
With Google for an ID token (no new origin, but two separate prompts), or
no identity (no email, and resume could not tell two Google accounts
apart). Both rejected; the cost is one more Google origin in `connect-src`.

### Code placement (ports and adapters)

Follows [docs/architecture.md](../../../docs/architecture.md) and ADRs
0003–0008; this section only maps the change onto those layers.

```
SourceReader (providers/microsoft) ─┐
                                    ├─> plan() ─> MigrationPlan ─> session.run() ─> Report
TargetWriter (providers/google)    ─┘   (pure)                    (writes via TargetWriter,
JournalStore (providers/storage)   ─────────────────────────────── records IDs in journal)
```

- **Domain** `src/core/domain/`
  - `models.ts`: provider-neutral `SourceList`, `SourceTask`,
    `ChecklistItem`, `ZonedDateTime`, `Recurrence`, `TargetTask`,
    `TargetSubtask`, `ListTarget`, `TargetListRef`, `LossNote`,
    `MappedTask`, `MappingOptions`.
  - `errors.ts`: `ProviderError` with `kind`
    (`auth | throttled | transient | permanent`) — ADR 0007.
  - `mapping/`: pure `mapTask(source, options) → { target, losses }`, plus
    `htmlToText`, `recurrenceToText`, `toGoogleDueDate(dateTime, timeZone)`
    and list mapping. Windows time-zone names from Graph are mapped to IANA
    via a static table (Unicode CLDR `windowsZones`), then the calendar date
    is computed with `Intl.DateTimeFormat`.
- **Ports** `src/core/ports.ts`: `SourceReader`, `TargetWriter`,
  `JournalStore`, `AuthProvider`, `Clock`.
- **Engine** `src/core/engine/`
  - `plan.ts`: ordered operations (create list → tasks → subtasks) with
    stable operation keys.
  - `state-machine.ts`: states `idle → reading → ready → running ⇄ paused /
    needsReauth → done | cancelled | failed` as a discriminated union, pure
    `transition(state, event)` — ADR 0005.
  - `session.ts`: executes the plan through ports, applies transitions,
    exposes `subscribe()` / `getSnapshot()` — ADR 0006.
  - `journal.ts`: operation-key hashing and exactly-once checks — ADR 0008.
- **Adapters** `src/providers/`
  - `http/http-client.ts`: `fetch` wrapper with token injection, backoff
    with jitter, `Retry-After`, error → `ProviderError` mapping.
  - `microsoft/`: `auth.ts` (MSAL), `dto.ts` (Valibot schemas for Graph
    responses, ADR 0004), `reader.ts` (`SourceReader`).
  - `google/`: `auth.ts` (GIS token client), `dto.ts`, `writer.ts`
    (`TargetWriter`).
  - `storage/local-storage-journal.ts` (`JournalStore`).
- **UI** `src/app/`: `composition.ts` wires adapters into a session;
  `wizard/useStore.ts` (`useSyncExternalStore`) and `wizard/steps/*`.

Engine tests use in-memory fakes of every port; adapter tests use MSW with
recorded, anonymized fixtures in `__fixtures__/`.

### Exactly-once via a journal

Operation key = hash of (Microsoft account id, Google account id, source
list id, source task id or checklist item id). The journal in `localStorage`
maps an operation key to `pending:<epoch ms>` before a create and to the
Google id after it (ADR 0008, ADR 0011). Values that are neither are ignored,
so tampered storage cannot inject ids into API calls.

A create whose response was lost, or a pending key found after a reload, is
resolved by listing the target list's tasks updated since the pending time
(minus 5 minutes for clock skew) and matching title, notes and parent that
no other operation claimed. The fingerprint is compared in memory, never
stored. The session also remembers ids in memory before writing the journal,
and stops the run (`journalUnavailable`) if storage refuses a write.

Only the latest run loop may act (run counter); `start`, `load`, `reset`
and `resume` wait for an in-flight request of a previous loop, and the
snapshot exposes `busy` while one is still finishing.

Known limitation: lists have no "updated since" lookup, so a list whose
create response was lost may be created twice.

### Due dates

Microsoft To Do has dates without times, but Graph usually returns them as
the user's local midnight converted to UTC (a task due 10 March in Moscow
arrives as `2026-03-09T21:00:00` UTC). Rule in `toGoogleDueDate`, which
keeps the spec's "calendar date in the task's original time zone":

- a value that is midnight in its own zone is the intended calendar date,
  whatever zone the browser is in;
- a non-midnight value in UTC is converted to `MappingOptions.timeZone`
  (the user's zone, by default the browser's) to recover the user's date;
- a non-midnight value in any other zone keeps its own date and time.

Times written to notes carry their zone, e.g. `Due time: 15:30
(Europe/Berlin)`. Zone and DST arithmetic uses `@date-fns/tz` (`TZDate`); Windows zone names
are mapped to IANA with a table generated from Unicode CLDR
`windowsZones.xml` (`mapping/windows-zones.ts`). HTML bodies are converted
with `html-to-text`; operation keys are SHA-256 from `@noble/hashes`
(ADR 0012).

### Ordering

Google inserts new tasks at the top. Each create passes `previous` = the ID of
the previously created sibling, so the final order equals source order. The
source order is the Graph response order (Graph exposes no position field);
this is documented as a known limitation.

### Pacing and retries

One shared HTTP helper per provider: sequential requests, ~5 writes/s to
Google, exponential backoff with jitter, `Retry-After` honored. Reads retry
429/5xx/network errors. Writes retry only failures that certainly were not
applied (429, 403 `rateLimitExceeded` / `RESOURCE_EXHAUSTED`); a write
failure that may have been applied — including a 2xx whose body cannot be
read — is thrown at once as `transient` (ADR 0011). Rate limits have their
own waiting budget (90 s per request) because Google's per-minute limits
reset within a minute; a daily quota or a Retry-After over 60 s is thrown at
once. Errors keep only the cause's error name, never its message. In the engine, a final
`throttled` pauses the run as `rateLimited`; repeated ambiguous failures
pause it as `offline`; `permanent` marks the item failed and continues.

### Notes metadata block

Notes are composed as: full title (only if truncated) · body · checklist
(when subtasks are off) · metadata block. Appended after the body, separated by a line `— Migrated from Microsoft To Do —`,
one `Key: value` line per field. With "keep extra details" off there is no
block; status and due time, which their own requirements always keep, are
added as plain lines. Plain text only, so it reads well in every
Google Tasks client. Limits applied after composing: title 1024, notes 8192
characters.

### Configuration

`VITE_MS_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID` in `.env.local` (template in
`.env.example`). Client IDs are public by nature, but the hosted instance's
IDs are set as GitHub Actions variables so forks never deploy with them by
accident. `docs/self-hosting.md` walks through both registrations
(redirect URIs / JavaScript origins).

## Risks / Trade-offs

- [`$expand=checklistItems` may not be honored for every account type] →
  Detect missing `checklistItems` and fall back to the per-task endpoint;
  covered by a fixture test.
- [Google "unverified app" screen and 100-user cap on the hosted instance]
  → Submit for verification early; README tells users they can self-host
  with their own client ID meanwhile.
- [Graph returns no explicit task order] → Use response order; state it in the
  review step.
- [Large accounts hit Google's daily quota] → Show estimated request count in
  review; journal makes continuing the next day safe.
- [Third-party GIS script runs in our origin] → Pinned to Google's official
  URL in CSP; no other third-party script allowed (except the optional
  Cloudflare beacon of `add-visit-analytics`, ADR 0014).
- [Duplicate detection by fingerprint could match a pre-existing identical
  task when merging into an existing list] → Fingerprint lookup is limited to
  tasks created after the run started.

- [Microsoft blocks user consent for multitenant apps without a verified
  publisher in work/school tenants] → Personal Microsoft accounts work;
  work/school users see "admin approval required" (spec scenario) and can
  ask their administrator. Publisher verification needs a Microsoft partner
  ID and is a later step for the hosted instance.

## Migration Plan

Feature ships behind the wizard; no data migration of our own. Rollback is a
revert; users' already-migrated Google data is untouched.

## Open Questions

- Changing a review option or a conflict choice calls `session.load()`
  again, which re-reads the selected lists from Graph. Re-planning from the
  tasks already read would be enough (`plan()` is pure); a small engine API
  follow-up, no behavior change.

- Exact wording and icon set for lossy-conversion messages (copy work, does
  not affect behavior).
- Whether to offer a "Google default list name" override in review (can be a
  later small change).
