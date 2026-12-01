# OutDo

[![CI](https://github.com/krupni/outdo/actions/workflows/ci.yml/badge.svg)](https://github.com/krupni/outdo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Take your Microsoft To Do tasks with you.** Save your lists as CSV, JSON,
Markdown, iCalendar or Todoist files, ready for Excel, Notion, Todoist and
more. On your own instance OutDo can also move them straight to Google Tasks.
Free, open source, and it runs entirely in your browser.

**Use it:** [outdo.krupni.com](https://outdo.krupni.com) · **Privacy:**
[policy](https://outdo.krupni.com/privacy.html) · **Report a problem:**
[issues](https://github.com/krupni/outdo/issues)

> Microsoft retires the To Do apps on **30 June 2027** and does not move your
> tasks automatically
> ([Microsoft's announcement](https://support.microsoft.com/en-us/planner/to-do-to-planner)).

> **Status:** beta. Export to files works on the hosted site. The Google
> Tasks migration is built and tested but switched off there: Google requires
> an app verification for writing to Google Tasks, which this free project
> does not go through. Turn it on in your own instance with your own Google
> client ID ([self-hosting](docs/self-hosting.md)). Planned and in-flight
> work is in [`openspec/changes/`](openspec/changes/).

## Why OutDo

- **Nothing leaves your browser** except calls to Microsoft and Google
  themselves. No server, no database, no cookies; the hosted site only counts
  page views without cookies (Cloudflare Web Analytics).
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
   for read-only access to your tasks; OutDo forgets the sign-in when you
   close the tab.
2. **Pick your lists and where they go** — on one screen: the lists, whether
   to include completed tasks, and one destination: Google Tasks or a file
   format (CSV is preselected).
3. **Download or move.** For a file, the button says what you get
   (**Download CSV**, **Download Markdown**, …) and the file is saved right
   there; pick another format to download the same lists again. For Google
   Tasks, **Continue to Google Tasks** opens four steps:
   - **Connect Google** — a Google window asks for access to Google Tasks
     and your email address, nothing else;
   - **Review** — where each list goes (a name that already exists in
     Google can be merged or kept separate), what Google Tasks cannot store,
     and how many requests it will take; nothing is written before
     **Start migration**;
   - **Migrate** — live progress, pause, resume and cancel; if a sign-in
     expires, reconnect and it continues where it stopped;
   - **Report** — what was created, skipped or failed, **Retry failed**,
     and a report to download.

   Without a Google client ID (self-hosting), Google Tasks shows as "not
   available yet".

## What gets migrated

| Microsoft To Do                                                 | Google Tasks                          |
| --------------------------------------------------------------- | ------------------------------------- |
| List                                                            | Task list (default list → "My Tasks") |
| Title, body                                                     | Title, notes (HTML → plain text)      |
| Completed                                                       | Completed                             |
| Due date                                                        | Due date (time kept in notes)         |
| Checklist items (steps)                                         | Subtasks                              |
| Importance, start date, recurrence, reminder, categories, links | Text block in notes                   |
| Attachments                                                     | Listed by name only                   |

## Privacy

- **No server, no cookies set by OutDo.** The hosted site counts page views
  with Cloudflare Web Analytics (cookieless, no task or account data), only
  when built with `VITE_CF_ANALYTICS_TOKEN` (ADR 0014). Otherwise the page talks only
  to Microsoft (`login.microsoftonline.com`, `graph.microsoft.com`) and
  Google (`accounts.google.com`, `oauth2.googleapis.com` for revoking on
  Disconnect, `openidconnect.googleapis.com`, `tasks.googleapis.com`); the
  Content Security Policy blocks everything else.
- **Microsoft: read-only** (`Tasks.Read`). **Google:** Google Tasks plus your
  email (shown on screen) and account id (used only inside the hashed resume
  keys).
- **Tokens** stay in this tab: Microsoft's in `sessionStorage`, Google's in
  memory. Both are gone when you close the tab; **Disconnect** also revokes
  Google's.
- **Resume journal:** `localStorage` keeps opaque operation keys and Google
  ids so an interrupted migration can continue without duplicates — never
  titles, notes or other content. **Forget previous migrations** clears it.
- **Task content** goes only to Google Tasks or into a file you download.

## Export without Google

Choose a file format under **Where to?** and click the **Download …** button (for example **Download CSV**).
OutDo reads the lists from Microsoft (read-only), builds the file in your
browser and hands it to your browser's download. Google is not needed, and
nothing is sent anywhere else.

| Format      | File                                                          | Good for                                                                                                                                                                     |
| ----------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JSON        | `outdo-microsoft-todo-<date>.json`                            | Complete, versioned backup with every field OutDo reads                                                                                                                      |
| CSV         | `outdo-microsoft-todo-<date>.csv`                             | Excel, Numbers, Google Sheets (UTF-8, formula-safe)                                                                                                                          |
| Markdown    | `outdo-microsoft-todo-<date>.md`                              | Obsidian, Notion, any text editor (checkbox lists)                                                                                                                           |
| iCalendar   | `outdo-microsoft-todo-<date>.ics`                             | Thunderbird, Nextcloud Tasks, Evolution (`VTODO` with due dates, recurrence, reminders, steps as subtasks)                                                                   |
| Todoist CSV | `<list>.csv`, or `outdo-todoist-<date>.zip` for several lists | Todoist's project import (priorities, subtasks, recurring dates). Completed tasks are left out because Todoist cannot import them; lists over 300 tasks are split into parts |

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

Copy `.env.example` to `.env.local` and set:

- `VITE_MS_CLIENT_ID` — Application (client) ID of a Microsoft Entra app
  registration (platform **Single-page application**, redirect URI
  `http://localhost:5173/redirect.html`, API permission `Tasks.Read`).
  Without it the app runs, but Microsoft sign-in is disabled.
- `VITE_GOOGLE_CLIENT_ID` — Client ID of a Google Cloud OAuth client of type
  **Web application** (JavaScript origin `http://localhost:5173`, Google
  Tasks API enabled). Without it, Google Tasks shows as "not available yet".

Step-by-step registrations, also for your own hosted instance:
[docs/self-hosting.md](docs/self-hosting.md). Restart `pnpm dev` after
changing `.env.local`.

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
- To build for a sub-path (like GitHub Pages), set `BASE_PATH=/outdo/`.
  `VITE_SOURCE_URL` sets the "Source code" link in the footer.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The project uses
[OpenSpec](https://openspec.dev/) for spec-driven development. How the code
is organized: [docs/architecture.md](docs/architecture.md) and the
[decision records](docs/adr/).

## License

[MIT](LICENSE)
