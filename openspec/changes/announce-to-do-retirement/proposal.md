# Proposal

## Why

On 18 November 2026 Microsoft announced that the Microsoft To Do apps (web,
Windows, Mac, iOS, Android; personal and work or school accounts) retire on
30 June 2027, and that existing tasks are not moved automatically
([official page](https://support.microsoft.com/en-us/planner/to-do-to-planner)).
That is exactly the moment people need Relist, but the start page does not
say so. It also looks static: a text hero and lists of cards.

## What Changes

- A **retirement notice** above the hero: "Microsoft To Do apps retire on
  30 June 2027", a link to Microsoft's official announcement, and the days
  left, computed in the browser. After that date it says the apps were
  retired.
- A **headline and lead** that name the deadline and the fact that tasks do
  not move by themselves.
- Two **FAQ entries**: "Is Microsoft To Do really closing?" and "What happens
  to my tasks?", stating only what Microsoft's page says, with the link.
- A **migration illustration** in the hero (a To Do-style list whose tasks
  move to destination tiles), drawn with inline SVG and CSS, and a **preview
  of the "Where to?" screen** in a browser frame, built from the same
  components as the app. Both are decorative; animation stops with
  `prefers-reduced-motion`.
- Softer brand-colored background shapes in the hero.

Out of scope:

- Third-party logos (Microsoft, Google, others): names in text and generic
  icons only, as before.
- Images or video files, translations, a separate marketing site.
- Claims beyond Microsoft's official page (e.g. about personal-account
  replacements, which only the press reports).

Privacy impact:

- **Data read:** none new.
- **New network destinations:** none. The link to support.microsoft.com is a
  user navigation in a new tab, not a request by the page; the illustration
  and preview are inline, no assets are loaded.
- **New storage:** none.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `start-page`: adds the retirement notice, the retirement FAQ entries and
  the decorative illustration and preview. The capability is in flight in
  `redesign-start-and-destination` (not yet in `openspec/specs/`); this delta
  adds requirements and changes none.

## Impact

- `src/app/start/`: `RetirementNotice.tsx`, `MigrationIllustration.tsx`,
  `AppPreview.tsx`, `StartPage.tsx`; `src/app/strings.ts`; `src/index.css`
  (keyframes).
- No change to `src/core`, `src/providers`, the CSP or dependencies.
