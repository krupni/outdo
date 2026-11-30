# Architecture

OutDo is a static single-page app. All work happens in the browser: it reads
from Microsoft Graph and writes to the Google Tasks API directly. Hosted
builds made with an analytics token also load Cloudflare's cookieless
page-view beacon (ADR 0014); nothing else leaves the browser. This
document describes how the code is organized. The reasoning behind each
choice is in the [decision records](adr/).

Constraints that every design must respect (no backend, CSP allowlist,
read-only Microsoft access, no persisted content) live in
[`openspec/config.yaml`](../openspec/config.yaml).

## Layers (ports and adapters)

```
┌──────────────────── UI · src/app (React) ────────────────────┐
│  wizard steps, components, useMigration() hook                │
│  composition.ts — the composition root: wires adapters to core │
└──────────────────────────────┬───────────────────────────────┘
                               │ commands ↓   events ↑
┌──────────────── Engine · src/core/engine ────────────────────┐
│  plan() → MigrationPlan,  run() / pause() / cancel()          │
│  explicit state machine, resume journal                       │
└──────┬──────────────────┬──────────────────┬─────────────────┘
       │ ports (interfaces in src/core/ports.ts)
  SourceReader       TargetWriter       JournalStore · AuthProvider · Clock
       │                  │                  │
┌──────┴──────┐   ┌───────┴──────┐   ┌───────┴────────┐
│ microsoft/  │   │ google/      │   │ storage/       │  adapters
│ Graph + MSAL│   │ Tasks + GIS  │   │ localStorage   │  src/providers
└─────────────┘   └──────────────┘   └────────────────┘

Domain · src/core/domain — models and mapping rules: pure functions, no I/O
```

| Layer    | Folder                                 | Knows about        | Must not import                               |
| -------- | -------------------------------------- | ------------------ | --------------------------------------------- |
| Domain   | `src/core/domain`                      | nothing but itself | engine, ports, providers, app, React, any I/O |
| Engine   | `src/core/engine`, `src/core/ports.ts` | domain             | providers, app, React                         |
| Adapters | `src/providers/*`                      | domain, ports      | engine internals, app, React                  |
| UI       | `src/app`, `src/components`            | everything above   | providers — except `src/app/composition.ts`   |

**Dependency rule:** imports point inwards only (domain ← engine ← adapters
and UI). Biome enforces it with `noRestrictedImports` overrides in
[`biome.json`](../biome.json); a violation fails `pnpm lint`.

## Folder structure

```
src/
  core/
    domain/        models.ts, errors.ts, mapping/ (html, dates, recurrence, task, list)
    engine/        plan.ts, state-machine.ts, session.ts, journal.ts
    ports.ts       SourceReader, TargetWriter, JournalStore, AuthProvider, Clock
    testing/       in-memory fakes of every port — for tests only
  providers/
    http/          http-client.ts — fetch wrapper: token, retries, Retry-After, JSON batching (ADR 0013)
    microsoft/     auth.ts (MSAL), dto.ts (Valibot schemas), reader.ts, gate.ts (≤ 4 requests in flight)
    google/        auth.ts (Google Identity Services), dto.ts, writer.ts
    storage/       local-storage-journal.ts, memory-journal.ts (when storage is blocked)
  app/
    composition.ts real adapters → engine; tests wire fakes instead
    start/         start page shown before Microsoft is connected
    wizard/        Wizard.tsx (screens), steps/*, sign-in hook
    export/        in-place file export (useExport, ExportStatus)
    google/        Google path: GoogleFlow (one MigrationSession), ConnectGoogle, Review, Migrate, Report
    waits.ts       WaitNotices: "waiting before trying again" from the HTTP clients (WaitBanner)
    analytics.ts   optional Cloudflare Web Analytics beacon, only with a token (ADR 0014)
    testing/       UI-only fakes (e.g. Microsoft sign-in)
    layout/, theme/, destinations.ts, strings.ts, config.ts
  components/ui/   shadcn/ui components (generated, owned by the repo)
  lib/             tiny shared helpers (cn)
```

## How a migration flows

1. **Connect.** UI asks an `AuthProvider` adapter (MSAL / GIS) for a token
   via a popup. Tokens stay inside the adapter.
2. **Read.** The engine calls `SourceReader.readLists()` / `readTasks()`.
   The Microsoft adapter fetches Graph JSON, validates it with Valibot
   (`dto.ts`), and converts it to domain models. Raw DTOs never leave the
   adapter.
3. **Plan.** `plan()` (pure) applies the domain mapping to the selected
   lists and options and returns an ordered `MigrationPlan`: operations with
   stable keys, target payloads and expected losses. The review step renders
   the plan; nothing has been written yet.
4. **Run.** The session executes operations one by one through
   `TargetWriter`. Before each write it checks the `JournalStore`; after
   each success it records `operation key → Google ID`.
5. **Events.** The session emits state snapshots. React reads them with
   `useSyncExternalStore` through `useStore()`. One more small external
   store exists besides the engine's (ADR 0006 allows plain stores, no
   library): `WaitNotices` in `src/app/waits.ts`, fed by the HTTP clients'
   `onWait` in the composition root, so every screen can show "waiting
   before trying again" without passing it through the engine.
6. **Report.** The final snapshot holds created, skipped, failed and lossy
   items; the report step renders it and can download it as JSON.

## Engine state machine

```
idle → reading → ready → running ⇄ paused
                            │  ⇅
                            │  needsReauth
                            ↓
                   done | cancelled | failed
```

States are a TypeScript discriminated union; transitions are a pure function
`transition(state, event)`, so every path is unit-tested without I/O.

## Errors

Adapters convert transport failures into `ProviderError` with a `kind`:

| kind        | Meaning                                                      | Engine reaction                                                                                                        |
| ----------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `auth`      | token missing/expired/revoked                                | pause in `needsReauth`, resume after reconnect                                                                         |
| `throttled` | 429 / rate limit; the HTTP client already waited and retried | pause the run (`rateLimited`)                                                                                          |
| `transient` | network error, timeout, 5xx                                  | reads: retried by the HTTP client; writes: look the item up, then retry a few times, else pause (`offline`) — ADR 0011 |
| `permanent` | 4xx validation, not found                                    | mark item failed, continue                                                                                             |

Retry policy lives in the HTTP client, except that writes which may have
been applied are never retried blindly (ADR 0011): the engine looks the
item up first. The journal marks each key `pending` before a create, so a
reload during a write is resolved the same way.

## Testing

| Layer       | How                                                                                                  | Where                           |
| ----------- | ---------------------------------------------------------------------------------------------------- | ------------------------------- |
| Domain      | table-driven unit tests, no mocks                                                                    | next to the code, `*.test.ts`   |
| Engine      | in-memory fake adapters                                                                              | `src/core/engine/*.test.ts`     |
| Adapters    | MSW with recorded, anonymized API responses                                                          | `src/providers/**/__fixtures__` |
| UI          | Testing Library, engine replaced by a fake                                                           | `src/app/**/*.test.tsx`         |
| Whole build | `pnpm smoke`: real Chrome, CSP and same-origin checks (Cloudflare only if the build's CSP allows it) | `scripts/smoke.ts`              |

Fixtures must never contain real task content or account data.
