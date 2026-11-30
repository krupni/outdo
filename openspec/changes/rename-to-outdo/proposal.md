# Proposal

## Why

Before the first public release (GitHub Pages on a subdomain, a Product Hunt
launch), the project gets a name of its own. "Relist" is already used by
other products; **OutDo** says what it does ("out of To Do") and reads as
"outdo" — doing better than before.

## What Changes

- The product name becomes **OutDo** everywhere users see it (app shell,
  page title and description, copy, README, docs).
- Identifiers that carried the old name are renamed while nobody depends on
  them yet: export file names (`outdo-microsoft-todo-<date>.csv`,
  `outdo-todoist-<date>.zip`, `outdo-report-<date>.json`), the JSON export
  format tag, the iCalendar `PRODID` and UID domain, the `localStorage` keys
  (theme, journal) and the package name.
- The deploy workflow can serve the site at the root of a custom
  (sub)domain: a `PAGES_BASE_PATH` repository variable overrides the
  default `/<repo>/` base path.
- In-flight spec deltas that name files or the product are updated in place.
- A new mark that fits the name: the "O" of OutDo, open on the right, with
  an arrow leaving it (header logo and favicon; PNG/SVG exports for the
  OAuth consent screens, GitHub and Product Hunt are generated outside the
  repository).

Out of scope:

- Accepted ADRs keep the old name (they are never edited); a reader can map
  it from this change.
- A domain purchase, renaming the local folder.

Privacy impact:

- **Data read / network destinations / storage:** unchanged. Only the
  `localStorage` key names change; there are no users yet, so nothing needs
  migrating.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None as a delta of this change (`skip_specs: true`): the product name is not
a requirement, and the file names live in the in-flight `add-todo-export`
delta, which this change edits in place.

## Impact

Copy and constants across `src/app`, `src/core/domain/export`,
`src/providers/storage`, `public/`, `index.html`, `package.json`, docs,
OpenSpec artifacts of unarchived changes, `.github/workflows/deploy.yml`.
