# Tasks

Layers follow `docs/architecture.md`; decisions are in `design.md`.

## 1. Serializers (`src/core/domain/export`, pure)

- [x] 1.1 Define `ExportList`, `ExportOptions`, `ExportFile` and `fileName(format, date)`; verify a test for `relist-microsoft-todo-2026-03-10.csv` and the other extensions
- [x] 1.2 Implement `toJson` (versioned envelope, lists with full `SourceTask` data, no account data); verify tests that checklist, recurrence and reminder survive unchanged and that no account id appears
- [x] 1.3 Add `papaparse` and implement `toCsv` (fixed header, one row per task, joined multi-value cells, UTF-8 BOM, formula-injection prefix); verify tests for commas, quotes, line breaks, each injection prefix, and a round-trip parse with `Papa.parse`
- [x] 1.4 Implement `toMarkdown` (list headings, task and checklist checkboxes, indented details and notes, escaping); verify tests for checked/unchecked items, nested checklist and titles containing Markdown syntax
- [x] 1.5 Add `ical.js` and implement `toICalendar` (VTODO mapping table, RRULE conversion, VALARM, checklist VTODOs with RELATED-TO, SHA-256 UIDs); verify tests that parse the output with `ical.js` and check every row of the mapping table, including the weekly RRULE scenario
- [x] 1.6 Implement `toTodoistRecurrence` (Todoist English phrasings for daily, weekly with days, monthly by day and by weekday, yearly; `starting <date>` when due; undefined when not expressible); verify table-driven tests for every pattern and for unsupported ones
- [x] 1.7 Implement `toTodoistFiles` (Todoist header, task and INDENT 2 rows, explicit PRIORITY, DESCRIPTION from the Google notes mapping, checked items as done in DESCRIPTION, completed tasks left out, no BOM, 300-row parts that keep subtasks with their task, sanitized unique file names); verify tests for each scenario in the spec, including a 450-task list and priority never empty
- [x] 1.8 Add `fflate` and package several Todoist files into `relist-todoist-YYYY-MM-DD.zip` (single file downloaded as-is); verify a test that unzips the archive and finds one CSV per list

## 2. Export runner (`src/core/engine/export.ts`)

- [x] 2.1 Implement `runExport` (reads selected lists with `readTasks`, include-completed filter, progress callback, failure naming the list, dynamic import per format); verify tests with `FakeSourceReader` for progress, completed filtering, a failing list, and that no write port is touched

## 3. UI (`src/app`)

- [x] 3.1 Add `download.ts` (Blob + temporary `<a download>`, object URL revoked); verify a test that the URL is revoked and no network request is made
- [x] 3.2 Add the Export step (format picker with a one-line hint per format, including that Todoist CSV leaves out completed tasks; progress, error with retry, Download) and a "Download" action next to "Continue" on the list-selection step; verify component tests for each format, progress and retry
- [x] 3.3 Check bundle splitting: `pnpm build` shows `papaparse`, `ical.js` and `fflate` in separate chunks, not in the main bundle; `pnpm smoke` still passes

## 4. Docs and verification

- [x] 4.1 Update README (features, "Export without Google" section, format table) and justify the three new dependencies in this change's design (done) and in `SECURITY.md`'s dependency list if kept there; verify links
- [ ] 4.2 Manual check with a real account: open the CSV in a spreadsheet app, the Markdown in a viewer, import the `.ics` into Thunderbird or Nextcloud Tasks, and import the Todoist CSV into a test Todoist project (priorities, subtasks, recurring dates); record results in the PR

## Workflow follow-up

- Archive with `openspec archive add-todo-export` after merge.
