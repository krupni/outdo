# Design

## Context

The official site runs without a Google client ID. `googleAvailable`
already reaches the start page and the list picker; only the copy and the
decorative pictures still assumed Google.

## Decisions

### Variants next to the original copy

Each start-page text that mentions Google gets a files-only variant right
beside it in `src/app/strings.ts` (`leadFilesOnly`, `textFilesOnly`,
`filesOnly` on how-it-works steps, `aFilesOnly` on FAQ answers), so both
versions are reviewed together. `StartPage` and `ChooseLists`
(`destinationLeadFilesOnly`) already receive `googleAvailable` and pick the
variant; `MigrationIllustration` and `AppPreview` get a `google` prop and leave
the Google Tasks target out when it is false.

### Static texts lead with files

`index.html` meta tags, the preview image, README and `package.json` are
the same for every build, so they describe file export and mention Google
Tasks only as available to self-hosted instances (README).

### External API endpoints and OAuth scopes

None new. No CSP change.

## Risks / Trade-offs

- Every Google-related start-page string now has a files-only twin to keep
  in step by hand; the start-page test fails if Google appears outside the
  destinations list in a build without Google.
