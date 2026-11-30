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

- Five serializers as pure functions over domain models, fully unit-tested.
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
  `toJson`, `toCsv`, `toMarkdown`, `toICalendar`, `toTodoist` (with
  `toTodoistFiles` for the per-list CSVs), plus
  `fileName(format, options, prefix?, extension?)`. Input: `ExportList[]`
  (`{ list: SourceList; tasks: SourceTask[] }`) and `ExportOptions`
  (`timeZone`, `exportedAt`). Output: `ExportFile` (`{ name: string;
  mimeType: string; content: string | Uint8Array }`; binary only for the zip).
  `task-view.ts` holds the shared human-readable view of a task, `ids.ts`
  the id hashing.
- `src/core/engine/export.ts` — `runExport(reader, request, onProgress)` with
  `request = { format, lists, includeCompleted, options }`: reads the
  selected lists in order with `readTasks`, filters completed tasks when
  asked, reports `{ done, total }` (lists read so far; up to 3 lists are read at
once since `speed-up-microsoft-reading`), and throws an
  `ExportReadError` (the failed `SourceList` plus its `ItemError`), so the UI
  can name the list and ask for a new sign-in when the error kind is `auth`.
  Serializers are loaded with dynamic `import()` per format.
- `src/app/wizard/steps/Export.tsx` — format picker, progress, error with
  retry (or "sign in again" for `auth` errors), and the download. The
  list-selection step passes the selected lists to it.
  `src/app/download.ts` turns the content into a Blob, clicks a temporary
  `<a download>`, and revokes the object URL 30 s later (an immediate revoke
  can cancel the download in Firefox and Safari).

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

`SourceTask` is serialized as-is except for ids: Graph To Do ids are
Exchange identifiers that embed the mailbox (for personal accounts, the
account's CID), so list, task and checklist ids are replaced by the first 32
hex characters of SHA-256 over the source ids (`@noble/hashes`, already a
dependency). They stay stable across exports. No account id, e-mail or token
is included.

Links: the human-readable formats only make `http:`, `https:` and `mailto:`
links clickable (Markdown link, iCal `URL`); others are written as plain
text. Markdown notes escape `<` and `>` so viewers never render HTML. CSV
formula neutralization also catches formulas behind leading spaces.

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
| categories | `CATEGORIES`; the list name is added as one more `CATEGORIES` value, because VTODO has no list property and most apps group imports by category |
| createdAt | `CREATED` |
| reminder (only when on) | `VALARM` with `ACTION:DISPLAY`, absolute `TRIGGER` |
| recurrence | `RRULE` (daily/weekly/monthly/yearly, `INTERVAL`, `BYDAY`, `BYMONTHDAY`, `BYSETPOS`, `BYMONTH`, `COUNT`/`UNTIL`); unknown patterns only as DESCRIPTION text |
| links | `URL` (first) and DESCRIPTION lines |
| checklist items | extra `VTODO`s with `RELATED-TO;RELTYPE=PARENT` |

`UID` = SHA-256 (`@noble/hashes`) of the list and task ids, as
`<hex>@relist` — stable across exports, reveals no account data.

### Todoist CSV — `papaparse` + `fflate`

Follows Todoist's import template (help article "Format a CSV file to import
into Todoist"): header `TYPE, CONTENT, DESCRIPTION, PRIORITY, INDENT, AUTHOR,
RESPONSIBLE, DATE, DATE_LANG, TIMEZONE, DURATION, DURATION_UNIT, meta,
DEADLINE, DEADLINE_LANG, IS_COLLAPSED`, UTF-8 **without** BOM (a BOM would
corrupt the `TYPE` header).

| Source | Todoist row |
|---|---|
| task | `TYPE=task`, `INDENT=1`, `CONTENT`=title |
| notes and details | `DESCRIPTION` = the same text as Google notes (`mapTask(...).target.notes`), so both targets read alike; checked checklist items listed there as done |
| importance | `PRIORITY`: high 1, normal/low 4 — always written, because an empty cell means p1 (highest) |
| due date | `DATE` as `YYYY-MM-DD` (time appended when real), `DATE_LANG=en` |
| recurrence | `DATE` as Todoist's English natural language, `starting <due date>` appended when there is a due date: `every day`, `every 3 days`, `every monday, thursday`, `every weekday`, `every 2 weeks on friday` (one weekday only when the interval is above 1), `every 15th`, `every last friday`, `every 3rd tuesday`, `every mar 10th`. Not expressed, so left to DESCRIPTION only: several weekdays every N weeks, monthly or yearly intervals above 1, relative yearly patterns, unknown patterns, and ranges that end (by date or count) |
| open checklist item | `TYPE=task`, `INDENT=2` row right after its task, same `PRIORITY` |
| categories, reminder, start date, links, attachments | DESCRIPTION metadata block (as in the Google mapping) |
| completed task | left out (Todoist cannot import completed tasks); the step says so |

No formula-injection prefix here: Todoist is not a spreadsheet (residual risk: someone may still open the file in Excel, so the step's hint says it is for importing into Todoist, not for spreadsheets), and a
leading `'` would show up in task names. `AUTHOR`, `RESPONSIBLE`,
`TIMEZONE` stay empty (Todoist fills them in); `TIMEZONE` empty lets Todoist
use the account's zone.

Splitting: rows are grouped as "task + its subtasks"; groups are packed into
parts of at most 300 task rows (Todoist's per-project limit). A list that
fits is `<list>.csv`, otherwise `<list> (part N of M).csv`. File names are
sanitized (no `/ \ : * ? " < > |`, trimmed, max 100 characters, duplicates
numbered).

Packaging: one file is downloaded as-is; several are zipped with **fflate**
(≈156M downloads/week, no dependencies, MIT) as
`relist-todoist-YYYY-MM-DD.zip`. `jszip` was the alternative: older API,
four dependencies, dual MIT/GPL licence.

### Bundle size

`papaparse` (~20 KB), `ical.js` (~76 KB min) and `fflate` (~10 KB for zip)
are imported dynamically inside the serializers' loaders, so they are fetched
(from our own origin) only when a user exports in that format. CSP is
unaffected.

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
- [Todoist parses DATE as natural language and may read a phrase
  differently than intended] → Only a small set of tested phrasings is
  generated; anything else stays in DESCRIPTION. Verified in the manual
  import (task 4.2).
- [Todoist changes its template] → The header is one constant; the help
  article is linked from the code.

## Migration Plan

Additive feature; no data migration. Rollback is a revert.
