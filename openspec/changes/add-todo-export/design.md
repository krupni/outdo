# Design

## Context

Builds on `add-todo-to-google-tasks-migration`: Microsoft sign-in, the Graph
reader (`SourceReader.readTasks`), `Discovery` and the list-selection step
exist. Requirements are in `specs/todo-export/spec.md`; motivation in
proposal.md.

External endpoints and scopes: **no new ones.** The export uses
`GET /v1.0/me/todo/lists/{listId}/tasks` (and its per-task fallbacks) from
the existing reader, scope `Tasks.Read`. The download itself makes no
request.

## Goals / Non-Goals

**Goals:**

- Four serializers as pure functions over domain models, fully unit-tested.
- Standard, interoperable output: RFC 4180 CSV, RFC 5545 iCalendar,
  CommonMark-safe Markdown, versioned JSON.
- No impact on first-load size: format libraries are loaded only when that
  format is exported.

**Non-Goals:**

- Streaming very large exports; accounts with tens of thousands of tasks
  still fit comfortably in memory.

## Decisions

### Code placement

- `src/core/domain/export/` — pure serializers, one module per format:
  `toJson`, `toCsv`, `toMarkdown`, `toICalendar`, plus `fileName(format,
  date)`. Input: `ExportList[]` (`{ list: SourceList; tasks: SourceTask[] }`)
  and `ExportOptions` (`timeZone`, `exportedAt`). Output: `{ content: string;
  mimeType: string; extension: string }`.
- `src/core/engine/export.ts` — `runExport(reader, lists, options,
  onProgress)`: reads the selected lists in order with `readTasks`, filters
  completed tasks when asked, reports `{ done, total, currentList }`, and
  throws a `ProviderError` naming the failed list id. Serializers are loaded
  with dynamic `import()` per format.
- `src/app/wizard/steps/Export.tsx` — format picker, progress, error with
  retry, and the download. `src/app/download.ts` turns a string into a Blob,
  clicks a temporary `<a download>`, and revokes the object URL right after.

### Field rendering

All human-readable formats reuse the migration's domain helpers, so text is
identical everywhere: `htmlToText` for bodies, `toGoogleDueDate` /
`toLocalDateTime` for dates in the user's zone, `recurrenceToText` for
schedules. JSON keeps Microsoft's original values instead.

### JSON

```json
{ "format": "relist.microsoft-todo-export", "version": 1,
  "exportedAt": "2026-03-10T09:00:00.000Z", "source": "Microsoft To Do",
  "lists": [{ "id", "name", "kind", "shared", "tasks": [SourceTask…] }] }
```

`SourceTask` is serialized as-is (ids are Graph task ids, not account ids).
No account id, e-mail or token is included.

### CSV — `papaparse`

`Papa.unparse` (RFC 4180 quoting) with a fixed header: List, Title, Status,
Importance, Due date, Due time, Start date, Reminder, Repeats, Completed at,
Categories, Notes, Checklist, Links, Attachments, Created. Multi-value cells
are joined with `; ` (checklist as `[x] milk; [ ] bread`). A UTF-8 BOM is
prepended so Excel detects the encoding. Formula injection (OWASP): any cell
starting with `=`, `+`, `-`, `@`, tab or carriage return gets a leading `'`.

### Markdown — own code

Markdown output is a few lines of templating, not parsing, so no package is
needed (ADR 0012 covers parsing/protocols). `# List`, then per task
`- [ ] Title` / `- [x] Title`, details as indented `- Due: …` lines, notes as
an indented block, checklist as nested checkboxes. Characters with Markdown
meaning in titles (`\ * _ [ ] # < > |` and leading `- + 1.`) are
backslash-escaped.

### iCalendar — `ical.js` (Mozilla)

`ical-generator` and `ics`, the two most used generators, only produce
VEVENT. `ical.js` (≈1.6M downloads/week, no dependencies, the library behind
Thunderbird's calendar) builds arbitrary components and handles RFC 5545
escaping and line folding; it also parses, which the tests use to validate
the output. Its last release is August 2025, slightly outside ADR 0012's
"released within a year" guideline; accepted because the format is stable
and the library is mature and widely embedded. Licence MPL-2.0 (file-level
copyleft) is compatible with an MIT project using it unmodified.

Mapping per task (`VTODO`):

| Source | iCalendar |
|---|---|
| title | `SUMMARY` |
| body (as text) + details that have no property | `DESCRIPTION` |
| status | `STATUS`: notStarted/waitingOnOthers/deferred → `NEEDS-ACTION`, inProgress → `IN-PROCESS`, completed → `COMPLETED` (original status also in DESCRIPTION) |
| completedAt | `COMPLETED` (UTC) |
| due / start | `DUE` / `DTSTART` as `VALUE=DATE` (time-of-day only when real) |
| importance | `PRIORITY`: high 1, normal 5, low 9 |
| categories | `CATEGORIES` |
| createdAt | `CREATED` |
| reminder (only when on) | `VALARM` with `ACTION:DISPLAY`, absolute `TRIGGER` |
| recurrence | `RRULE` (daily/weekly/monthly/yearly, `INTERVAL`, `BYDAY`, `BYMONTHDAY`, `BYSETPOS`, `BYMONTH`, `COUNT`/`UNTIL`); unknown patterns only as DESCRIPTION text |
| links | `URL` (first) and DESCRIPTION lines |
| checklist items | extra `VTODO`s with `RELATED-TO;RELTYPE=PARENT` |

`UID` = SHA-256 (`@noble/hashes`) of the list and task ids, as
`<hex>@relist` — stable across exports, reveals no account data.

### Bundle size

`papaparse` (~20 KB) and `ical.js` (~76 KB min) are imported dynamically
inside the CSV and iCalendar serializers' loaders, so they are fetched (from
our own origin) only when a user exports in that format. CSP is unaffected.

## Risks / Trade-offs

- [Apps interpret VTODO differently (e.g. subtasks via RELATED-TO are shown
  by Thunderbird and Nextcloud, ignored by some others)] → Checklist items
  are also listed in DESCRIPTION so nothing is invisible.
- [CSV opened in Excel with a non-UTF-8 default] → BOM; documented in the UI
  hint for the format.
- [Large lists take time to read] → Progress per list; reads are the same
  paced, retried requests as the migration.
- [`ical.js` release cadence] → Pinned in the lockfile; easy to swap for own
  RFC 5545 code if it stalls, since the serializer interface hides it.

## Migration Plan

Additive feature; no data migration. Rollback is a revert.
