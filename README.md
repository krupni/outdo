# Relist

Move your tasks from **Microsoft To Do** to **Google Tasks** — privately, in
your browser. Or download them as a file: JSON, CSV, Markdown, iCalendar or
Todoist CSV.

> **Status:** early development. The app shell is in place; the migration
> itself is planned in [`openspec/changes/`](openspec/changes/).

## Why Relist

- **Nothing leaves your browser** except calls to Microsoft and Google
  themselves. No server, no database, no analytics.
- **Read-only** access to Microsoft To Do — your source data is never changed.
- **Review before you migrate** — see exactly what will be copied and what
  Google Tasks can't represent (recurrence, reminders, importance are kept as
  text in notes).
- **Export without Google** — download your lists as a file for a backup,
  a spreadsheet or another to-do app. Built in your browser, never uploaded.
- **Safe to re-run** — interrupted migrations resume without duplicates.
- **Open source and self-hostable** with your own OAuth client IDs.

## How it works

1. **Connect Microsoft To Do** on the start page. A Microsoft window asks
   for read-only access to your tasks; Relist forgets the sign-in when you
   close the tab.
2. **Pick your lists and where they go** — on one screen: the lists, whether
   to include completed tasks, and one destination: Google Tasks or a file
   format (CSV is preselected).
3. **Download or move.** For a file, the button says what you get
   (**Download CSV**, **Download Markdown**, …) and the file is saved right
   there; pick another format to download the same lists again. For Google
   Tasks, **Continue to Google Tasks** opens the migration steps (connect
   Google, review, migrate, report) — shown as "not available yet" until the
   migration lands.

## What gets migrated (planned)

| Microsoft To Do                                                 | Google Tasks                          |
| --------------------------------------------------------------- | ------------------------------------- |
| List                                                            | Task list (default list → "My Tasks") |
| Title, body                                                     | Title, notes (HTML → plain text)      |
| Completed                                                       | Completed                             |
| Due date                                                        | Due date (time kept in notes)         |
| Checklist items (steps)                                         | Subtasks                              |
| Importance, start date, recurrence, reminder, categories, links | Text block in notes                   |
| Attachments                                                     | Listed by name only                   |

## Export without Google

Choose a file format under **Where to?** and click the **Download …** button (for example **Download CSV**).
Relist reads the lists from Microsoft (read-only), builds the file in your
browser and hands it to your browser's download. Google is not needed, and
nothing is sent anywhere else.

| Format      | File                                                           | Good for                                                                                                                                                                     |
| ----------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JSON        | `relist-microsoft-todo-<date>.json`                            | Complete, versioned backup with every field Relist reads                                                                                                                     |
| CSV         | `relist-microsoft-todo-<date>.csv`                             | Excel, Numbers, Google Sheets (UTF-8, formula-safe)                                                                                                                          |
| Markdown    | `relist-microsoft-todo-<date>.md`                              | Obsidian, Notion, any text editor (checkbox lists)                                                                                                                           |
| iCalendar   | `relist-microsoft-todo-<date>.ics`                             | Thunderbird, Nextcloud Tasks, Evolution (`VTODO` with due dates, recurrence, reminders, steps as subtasks)                                                                   |
| Todoist CSV | `<list>.csv`, or `relist-todoist-<date>.zip` for several lists | Todoist's project import (priorities, subtasks, recurring dates). Completed tasks are left out because Todoist cannot import them; lists over 300 tasks are split into parts |

The "Include completed tasks" choice applies to every format.

## Roadmap

1. [`scaffold-web-app`](openspec/changes/scaffold-web-app/) — Vite + React +
   Tailwind + shadcn/ui shell, CSP, CI, GitHub Pages.
2. [`add-todo-to-google-tasks-migration`](openspec/changes/add-todo-to-google-tasks-migration/)
   — sign-in, mapping, migration engine, wizard UI.
3. [`add-todo-export`](openspec/changes/add-todo-export/) — download lists
   as JSON, CSV, Markdown, iCalendar or Todoist CSV.
4. [`redesign-start-and-destination`](openspec/changes/redesign-start-and-destination/)
   — start page, and lists plus destination on one screen.
5. Later: Russian/English UI, end-to-end tests.

## Development

Everything runs locally with Node — no Docker needed.

**Requirements**

- **Node.js 24 LTS** (the repo pins it in `.nvmrc`; 22.12+ also works).
  Install it with any version manager, e.g. `fnm use` or `mise use node@24`.
- **pnpm 12** (exact version pinned in `package.json` → `packageManager`).
  Install with `npm install --global pnpm@12`. Older standalone pnpm 10
  installs cannot switch to pnpm 12 automatically, and Corepack cannot run
  pnpm 12 either.

**Configuration**

Copy `.env.example` to `.env.local` and set `VITE_MS_CLIENT_ID` to the
Application (client) ID of a Microsoft Entra app registration (platform
**Single-page application**, redirect URI `http://localhost:5173/redirect.html`,
API permission `Tasks.Read`). Without it the app runs, but Microsoft sign-in
is disabled.

**Commands**

```bash
pnpm install      # install dependencies (supply-chain rules in pnpm-workspace.yaml)
pnpm dev          # dev server with hot reload at http://localhost:5173
pnpm build        # production build into dist/ (adds the CSP meta tag)
pnpm preview      # serve dist/ locally
pnpm lint         # Biome: lint + format check (pnpm format to auto-fix)
pnpm typecheck    # TypeScript 7
pnpm test         # Vitest unit and component tests
pnpm test:coverage # tests + coverage thresholds (report in coverage/)
pnpm smoke        # opens dist/ in your installed Chrome, fails on any
                  # third-party request or CSP violation (run after build)
pnpm openspec validate --all --strict
```

**Stack:** Vite 8 · React 19 + React Compiler · TypeScript 7 · Tailwind CSS 4
· shadcn/ui (Radix) · Biome · Vitest · pnpm 12.

**Notes**

- The dev server has no CSP (Vite needs inline scripts for hot reload); the
  policy only applies to the production build. Check it with
  `pnpm build && pnpm smoke`.
- To build for a sub-path (like GitHub Pages), set `BASE_PATH=/relist/`.
  `VITE_SOURCE_URL` sets the "Source code" link in the footer.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The project uses
[OpenSpec](https://openspec.dev/) for spec-driven development. How the code
is organized: [docs/architecture.md](docs/architecture.md) and the
[decision records](docs/adr/).

## License

[MIT](LICENSE)
