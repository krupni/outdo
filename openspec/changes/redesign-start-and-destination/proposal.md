# Proposal

## Why

Most people who open OutDo want one thing: their To Do lists in a file
(often just a CSV) or in Google Tasks. Today they first see a bare
"Connect Microsoft" card and a six-step stepper built for the Google
migration (connect Microsoft, choose lists, connect Google, review,
migrate, report); exporting is a secondary "Download" button that opens
yet another screen. The first screen does not say what OutDo can do,
which formats exist, that it is free, or that nothing leaves the browser —
the very things that decide whether someone trusts it with their tasks.

## What Changes

- **Start page.** Before Microsoft is connected, the app shows a start page
  instead of the stepper and step card:
  - a hero with a clear headline, a one-sentence explanation and the
    primary action "Connect Microsoft To Do";
  - every destination at a glance: Google Tasks, CSV, JSON, Markdown,
    iCalendar and Todoist CSV;
  - trust points: runs in your browser with no server of ours, no
    analytics (since ADR 0014: cookieless visit counts on the hosted site) and no cookies set by OutDo, read-only access to Microsoft,
    free and open source (with the source link);
  - a three-step "How it works" and a short FAQ.
- **One screen to choose lists and destination.** After connecting, the
  user sees one screen with the lists and a single "Where to?" choice of
  six tiles: Google Tasks or one of the five file formats. The main button
  says what will happen ("Download CSV", "Continue to Google Tasks").
- **Export in place.** Choosing a file format and pressing the button
  downloads the file right there, with progress, errors and "download in
  another format" on the same screen. The separate Export screen is
  removed.
- **Steps only where they help.** The file path has no multi-step
  indicator. The Google path shows its own steps (connect Google, review,
  migrate, report) once the user continues to Google.
- **Google tile availability.** When this build has no Google sign-in
  configured (today: always, until the migration change lands), the Google
  Tasks tile is shown but disabled with the reason.
- **Visual refresh.** A brand accent color on top of the existing shadcn
  theme, icons for each destination, a sticky action bar on small screens,
  and consistent light and dark mode. Page title and meta description
  mention export as well as migration.

Out of scope:

- New export formats, changes to file contents, or several formats in one
  download.
- Building the Google migration itself (`add-todo-to-google-tasks-migration`).
- Translations / a language switcher (copy stays in `strings.ts`, English).
- A marketing site separate from the app, screenshots or videos.
- Third-party logos (Microsoft, Google, Todoist): destinations use generic
  icons and text, which also keeps the "no third-party assets" rule.
- Any statement that Microsoft is retiring To Do: we have no source for it
  (see Open questions in design.md).

Privacy impact:

- **Data read:** unchanged.
- **New network destinations:** none. No web fonts, images or scripts from
  other origins; icons come from the bundled `lucide-react`.
- **New storage:** none. The page's privacy claims ("no cookies set by
  OutDo", "sign-in ends when you close the tab") describe current
  behavior and are covered by tests so they stay true.

## Capabilities

### New Capabilities

- `start-page`: what the user sees before connecting Microsoft — purpose,
  destinations, privacy and cost statements, how it works, FAQ, and the
  entry action.
- `destination-choice`: choosing lists and one destination (Google Tasks
  or a file format) on one screen, the action that follows from it, and
  in-place export.

### Modified Capabilities

None in `openspec/specs/` (it is still empty). Two in-flight deltas
describe the old flow and are aligned by this change's tasks:

- `add-todo-to-google-tasks-migration` → `migration-run` "Guided steps":
  the step list becomes "connect Microsoft, choose lists and destination",
  then the Google steps only when Google Tasks is chosen.
- `add-todo-export` → `todo-export` "Export without Google" and "Format
  choice": the download is triggered from the destination choice, not
  from a "Download" button next to "Continue".

## Impact

- `src/app`: new `start/StartPage.tsx`; `ChooseLists` becomes the
  lists-and-destination screen; `Export.tsx` turns into an inline export
  panel; `Wizard.tsx` and `Stepper.tsx` adapt steps to the destination;
  `AppShell.tsx` header/footer; `strings.ts`; `index.css` accent tokens.
- `index.html`: title and meta description.
- No change to `src/core`, `src/providers`, `csp.config.ts` or
  dependencies.
- README: "How it works" wording and screenshots description, if any.
