# Proposal

## Why

Not everyone wants Google Tasks. People also want a personal backup of
Microsoft To Do, a spreadsheet of their tasks, notes for Obsidian, or a file
for another task app. Relist already signs in to Microsoft, reads the lists
and lets the user choose them; producing a file from that data needs no
Google account, no OAuth verification and no server.

## What Changes

- After choosing lists, the user can **download** them instead of (or before)
  migrating, in one of five formats:
  - **JSON** — a complete, versioned backup of everything Relist reads;
  - **CSV** — one row per task for Excel, Numbers and Google Sheets;
  - **Markdown** — readable notes: lists as headings, tasks as checkboxes;
  - **iCalendar (.ics, VTODO)** — standard task format for Thunderbird,
    Nextcloud Tasks, Evolution and other apps;
  - **Todoist CSV** — Todoist's own import template, one file per list
    (Todoist imports one project per file, up to 300 tasks), packed into a
    zip when there is more than one file.
- The selected lists are read in full with visible progress; the
  "include completed tasks" choice applies.
- The file is built in the browser and saved through the browser's download;
  nothing is uploaded or stored.

Out of scope:

- Importing any of these files back into Relist or into Microsoft To Do.
- Exporting from Google Tasks.
- Attachment content (names only, as in the migration).
- Direct migration to Todoist through its API: Todoist's OAuth needs a
  client secret, which a backend-free app cannot keep.
- Other app-specific layouts (e.g. TickTick); the general formats cover
  them where those apps import standard files.
- Several formats in one download.

Privacy impact:

- **Data read:** the same Microsoft To Do data as the migration, for the
  selected lists only.
- **New network destinations:** none (reads go to Microsoft Graph, already
  allowed).
- **New storage:** none. The file exists only as the user's download; the
  in-memory copy is released after the download starts. No account ids or
  tokens are written into the files.

## Capabilities

### New Capabilities

- `todo-export`: downloading the selected Microsoft To Do lists as a JSON,
  CSV, Markdown or iCalendar file, built locally in the browser.

### Modified Capabilities

None. (The wizard flow and list selection belong to
`add-todo-to-google-tasks-migration`, which is not archived yet; this change
only adds a download path next to "Continue".)

## Impact

- Depends on `add-todo-to-google-tasks-migration` tasks 4.x (Microsoft
  reading) and 6.3 (list selection), both done.
- New code: `src/core/domain/export/` (pure serializers), an export runner
  in `src/core/engine/`, an export step in `src/app/wizard/steps/`.
- New dependencies (ADR 0012): `papaparse` (CSV writing, RFC 4180),
  `ical.js` (RFC 5545 iCalendar with VTODO) and `fflate` (zip for the
  Todoist files); dev: `@types/papaparse`.
