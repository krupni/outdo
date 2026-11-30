# Design

## Context

UI-only change to the start page from `redesign-start-and-destination`; see
proposal.md for why.

## Decisions

- **Date and link as constants** in `strings.ts` next to the copy
  (`retirement.date = '2027-06-30'`, `retirement.url`). Days left =
  calendar days from the user's local today to 30 June 2027; the component
  takes an injectable `now` for tests. On and after the date: "retired".
- **Illustration** (`MigrationIllustration.tsx`): an inline SVG card with
  four task rows on the left and destination chips on the right; dots
  travel along the curved paths with SVG `<animateMotion>` (works in every
  browser, unlike `offset-path` on SVG). CSS media queries cannot stop SVG
  animations, so a `useReducedMotion` hook leaves the dots out when the user
  prefers reduced motion. `aria-hidden`.
- **Preview** (`AppPreview.tsx`): a static, scaled-down rendering of the
  "Where to?" screen (window chrome, two list rows, the six destination
  tiles from `destinations.ts`, the "Download CSV" button), not interactive
  (`aria-hidden`, `inert`). Built from Tailwind, so it follows light and
  dark mode and stays crisp; no screenshot file to keep in sync.
- **Background**: two blurred radial shapes in `--primary` / `--brand-soft`
  behind the hero.

### External API endpoints and OAuth scopes

None. The only new URL is a link the user may follow.

## Risks / Trade-offs

- [Microsoft changes the date or the page] → date and link live in one
  place in `strings.ts`; the FAQ quotes only the official page.
- [Motion distracts] → short, slow loop, off with reduced motion.
