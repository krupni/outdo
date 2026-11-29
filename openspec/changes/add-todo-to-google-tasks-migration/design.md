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
- No content ever persisted by Relist itself.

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
| Microsoft Graph | List tasks (paged via `@odata.nextLink`) | `GET /v1.0/me/todo/lists/{listId}/tasks?$top=100&$expand=checklistItems,linkedResources` | `Tasks.Read` |
| Microsoft Graph | Checklist fallback | `GET /v1.0/me/todo/lists/{listId}/tasks/{taskId}/checklistItems` | `Tasks.Read` |
| Microsoft Graph | Attachment names | `GET /v1.0/me/todo/lists/{listId}/tasks/{taskId}/attachments?$select=name` (only when `hasAttachments`) | `Tasks.Read` |
| Google identity | Token client script | `https://accounts.google.com/gsi/client` | — |
| Google identity | Token popup and revoke | `https://accounts.google.com/o/oauth2/*` | `https://www.googleapis.com/auth/tasks` |
| Google Tasks | List/create task lists | `GET/POST https://tasks.googleapis.com/tasks/v1/users/@me/lists` | `https://www.googleapis.com/auth/tasks` |
| Google Tasks | Create task / subtask | `POST https://tasks.googleapis.com/tasks/v1/lists/{tasklist}/tasks?parent=&previous=` | same |

CSP additions: `connect-src` → `login.microsoftonline.com`,
`graph.microsoft.com`, `accounts.google.com`, `tasks.googleapis.com`;
`script-src` and `frame-src` → `accounts.google.com`; `frame-src` →
`login.microsoftonline.com` (MSAL silent iframe).

## Decisions

### Microsoft auth: MSAL.js with popup, sessionStorage cache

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

### Engine architecture (`src/core`)

```
SourceReader (providers/microsoft)  ─┐
                                     ├─> plan()  ─> MigrationPlan ─> run() ─> Report
TargetWriter (providers/google)     ─┘         (pure)            (side effects via TargetWriter)
```

- `models.ts`: provider-neutral `SourceList`, `SourceTask`, `TargetTask`,
  `LossNote`.
- `mapping/`: pure functions `mapTask(source, options) → { target, losses }`
  plus `htmlToText`, `recurrenceToText`, `toGoogleDueDate(dateTime, timeZone)`.
  Windows time-zone names from Graph are mapped to IANA via a static table
  (Unicode CLDR `windowsZones`), then the calendar date is computed with
  `Intl.DateTimeFormat`.
- `plan.ts`: builds an ordered list of operations (create list → create
  tasks → create subtasks) with stable operation keys.
- `engine.ts`: async runner with `pause()`, `resume()`, `cancel()`, emitting
  progress events; React subscribes via a thin hook in `src/app`.

Provider modules expose interfaces so the engine is tested against in-memory
fakes; provider HTTP code is tested with MSW against recorded fixtures.

### Exactly-once via a journal

Operation key = hash of (Microsoft account home ID, Google account ID,
source list ID, source task ID or checklist item ID). Journal in
`localStorage` maps operation key → created Google ID. Before each create
the engine checks the journal; after a successful create it writes the entry
immediately. Only opaque IDs are stored.

Edge case: request succeeded at Google but the response was lost (network
drop). On retry the engine first lists the target list's tasks updated since
the run started and matches by title + notes fingerprint computed in memory,
to avoid a duplicate.

### Ordering

Google inserts new tasks at the top. Each create passes `previous` = the ID of
the previously created sibling, so the final order equals source order. The
source order is the Graph response order (Graph exposes no position field);
this is documented as a known limitation.

### Pacing and retries

One shared HTTP helper per provider: sequential requests, ~5 writes/s to
Google, exponential backoff with jitter on 429/403 `rateLimitExceeded`/5xx,
honor `Retry-After` for Graph 429s, max 6 attempts, then mark the item failed
and continue.

### Notes metadata block

Appended after the body, separated by a line `— Migrated from Microsoft To Do —`,
one `Key: value` line per field. Plain text only, so it reads well in every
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
  URL in CSP; no other third-party script allowed.
- [Duplicate detection by fingerprint could match a pre-existing identical
  task when merging into an existing list] → Fingerprint lookup is limited to
  tasks created after the run started.

## Migration Plan

Feature ships behind the wizard; no data migration of our own. Rollback is a
revert; users' already-migrated Google data is untouched.

## Open Questions

- Exact wording and icon set for lossy-conversion messages (copy work, does
  not affect behavior).
- Whether to offer a "Google default list name" override in review (can be a
  later small change).
