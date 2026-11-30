# Design

## Context

The UI is `src/app`: `Wizard.tsx` keeps a step index over six fixed steps
(`STEPS`) and renders `ConnectMicrosoft`, `ChooseLists` (with an optional
"Download" button) and, when that button is used, a full-screen `Export`
card. `ConnectGoogle` is a placeholder. `Services` (composition root) has
`microsoft` and `todoReader` only; there is no Google adapter yet. The
theme is shadcn's neutral grayscale (`src/index.css`), the font is the
bundled Geist. See proposal.md for why the flow changes; the behavior is in
`specs/start-page` and `specs/destination-choice`.

## Goals / Non-Goals

**Goals:**

- Pure UI change: no edits to `src/core`, `src/providers`, the CSP or
  dependencies.
- Reuse the existing export engine (`runExport`), `saveFile`, discovery
  and selection logic unchanged.
- Keep every component testable with the fakes already used in
  `src/app/**/*.test.tsx`.

**Non-Goals:**

- Routing or URLs per screen (the app stays a single view; reload goes
  back to the start page or the lists screen, as today).
- Animations beyond CSS transitions that respect `prefers-reduced-motion`.

## Decisions

### 1. Screen model instead of a fixed step index

`Wizard` holds a small discriminated union instead of `step: number`:

```ts
type Screen =
  | { kind: 'start' }                 // no Microsoft account
  | { kind: 'choose' }                // lists + destination (+ inline export)
  | { kind: 'google'; step: GoogleStep } // connect-google | review | migrate | report
```

`start` vs `choose` is derived from whether an account is connected, so a
reload while signed in lands on `choose`. `STEPS` becomes `GOOGLE_STEPS`
(four entries) and `Stepper` is rendered only for `kind: 'google'`.
*Alternative:* keep six steps and hide some — rejected, the step index
would no longer match what is on screen and the tests get harder to read.

### 2. Destination as one value

```ts
type Destination = { kind: 'google' } | { kind: 'file'; format: ExportFormat }
```

Rendered as one native radio group (`<fieldset>` + `<input type="radio">`
styled as tiles, the pattern `Export.tsx` already uses), so arrow keys,
labels and screen readers work without a new component. Order: Google
Tasks, CSV, JSON, Markdown, iCalendar, Todoist CSV. Default
`{ kind: 'file', format: 'csv' }` (spec: "Default destination"). The
format list and hints move from `Export.tsx` into a shared
`destinations.ts` used by both the start page and the chooser, so they
cannot drift.

### 3. Inline export panel

`Export.tsx` is reduced to `useExport(reader)` (state machine: idle →
running → done | failed, the current logic) plus an `ExportStatus`
component for progress, confirmation and errors. `ChooseLists` renders it
under the destination group and disables the fieldsets while running.
The "Back" button and the separate Export screen go away.

### 4. Google availability

`Services` gets an optional `google?: AuthProvider` (existing port type,
no adapter). The tile is enabled only when it is set. Today the
composition root never sets it, so the tile is disabled with "Not
available yet"; the migration change fills it in without touching this
UI. `ConnectGoogle` stays the placeholder it is today.

### 5. Start page composition

`src/app/start/StartPage.tsx`, sections top to bottom:

1. **Hero** — eyebrow "Free · Open source · No sign-up"; headline
   "Take your Microsoft To Do tasks anywhere"; sub-line "Download your
   lists as CSV, JSON, Markdown, iCalendar or Todoist files — or move them
   straight into Google Tasks. Everything happens in your browser.";
   primary button "Connect Microsoft To Do", under it "Read-only access.
   OutDo never changes your tasks."; sign-in errors below the button.
2. **Destinations** — six compact cards from `destinations.ts`, each an
   icon, name and one line ("Spreadsheet for Excel, Numbers or Google
   Sheets"). Not interactive here: choosing happens after sign-in.
3. **Trust** — four items with icons: *Runs in your browser* (no server of
   ours; tasks go from Microsoft to your device or to Google), *No
   tracking* (no analytics, no ads, no cookies set by OutDo; since ADR 0014: "No cookies, no ads" with cookieless visit counts),
   *Read-only and temporary* (only permission to read tasks; sign-in ends
   when you close the tab), *Free and open source* (MIT, link to source).
4. **How it works** — 1 Connect Microsoft, 2 Pick lists and where they go,
   3 Get your file or open Google Tasks.
5. **FAQ** — an accordion from Radix (`radix-ui` is already a dependency;
   a `components/ui/accordion.tsx` wrapper in shadcn style). Its triggers
   are buttons with `aria-expanded`, which screen readers announce and
   jsdom tests can drive; native `<details>` was tried first, but jsdom
   does not open it on Enter, so the keyboard scenario could not be tested: Which Microsoft accounts work? What is in each
   format? Does OutDo see my tasks? (only this browser does) Why does the
   Microsoft window set cookies? (it is Microsoft's own sign-in page, not
   OutDo) Is it really free?

`ConnectMicrosoft`'s sign-in logic (busy state, error mapping) moves into
a `useMicrosoftSignIn` hook shared by the hero and the account bar on the
choose screen.

### 6. Visual system

- Brand accent via CSS variables only: `--primary` becomes a calm indigo
  (`oklch(0.51 0.19 268)` light / `oklch(0.7 0.15 268)` dark, checked for
  AA against `--primary-foreground`), plus `--brand-soft` for the hero
  backdrop and selected tiles. No other tokens change, so shadcn components
  keep working.
- Hero backdrop: a CSS radial gradient on `--brand-soft`; no images.
- Icons from `lucide-react` (already a dependency): `Sheet` CSV, `Braces`
  JSON, `FileText` Markdown, `CalendarCheck` iCalendar, `ListChecks`
  Todoist, `CircleCheckBig` Google Tasks; trust icons `MonitorSmartphone`,
  `EyeOff`, `LockKeyhole`, `Heart`. No third-party logos.
- Layout width grows from `max-w-3xl` to `max-w-5xl` for the start page;
  the choose screen stays `max-w-3xl` with a two-part card (lists, then
  "Where to?") and an action bar that is sticky at the bottom on every
  width (full-bleed below 640 px, a floating card above). Checked in the
  browser with 30 lists: on wider screens the list itself scrolls after
  26rem so "Where to?" stays near the top; on phones the page scrolls and
  the sticky bar keeps the action in reach (no nested scrolling).
- The header shows the logo mark (the favicon's shape, inline SVG),
  wordmark and the theme toggle. The footer keeps the privacy statement
  and the "Source code" link on every screen (spec `client-only-runtime`);
  the start page's trust section links to the source as well.
- Focus: when the screen changes, focus moves to the new screen's `h1`/
  `h2` (`tabIndex={-1}`) so keyboard and screen-reader users land in the
  right place.

### 7. Copy

All text goes into `strings.ts` under `start`, `destinations` and
`choose`. Claims are worded to match what the code does: "no cookies set by
OutDo" (theme uses `localStorage`, MSAL uses `sessionStorage`, no
`document.cookie`), not "no cookies at all", since Microsoft's sign-in
window sets its own.

### External API endpoints and OAuth scopes

None added or changed. The change uses only what the app already uses:
Microsoft identity (`login.microsoftonline.com`) and Microsoft Graph
(`graph.microsoft.com`, To Do read endpoints) with `Tasks.Read`, through
the existing adapters.

## Risks / Trade-offs

- [CSV as default may surprise people who came for Google Tasks] → Google
  Tasks is the first tile and the button label always names the result,
  so the outcome is never hidden.
- [Privacy claims could become false after a later change] → a test asserts
  `document.cookie` is empty after the flow, and the claims live in one
  place in `strings.ts` so reviewers see them.
- [Two in-flight changes describe the old flow] → tasks 1.x amend their
  spec deltas in this change's branch before code changes.
- [Larger start page delays first paint] → it is static JSX, no images or
  extra fonts; the export libraries stay in their lazy chunks.

## Migration Plan

UI only, ships in one release; rollback is reverting the commits. No
stored data changes.

## Open Questions

- Should the hero mention a Microsoft To Do retirement date? We found no
  official announcement, so the copy says nothing about it. If the owner
  has a source, a one-line notice with the link can be added to the hero
  without changing the specs.
