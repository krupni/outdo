# Proposal

## Why

Google Tasks needs the sensitive `tasks` scope. Until Google verifies the
app, every user sees an "unverified app" warning and the project is capped
at 100 users for its whole lifetime. The maintainer does not want to go
through Google's verification for a free side project, so the official site
runs without a Google client ID. The Google option then already shows as
"Not available yet", but the hero, how-it-works, FAQ, illustration, search
description and social preview still promise Google Tasks.

## What Changes

- The start page copy follows Google availability: without Google, the
  hero lead, the "Runs in your browser" trust item, the how-it-works steps
  and the FAQ talk about file export only, and the illustration shows only
  file formats. The destination lead in the list picker does the same.
  With Google, nothing changes. The destinations list keeps
  Google Tasks, marked "Not available yet" (unchanged behavior).
- Static texts that cannot know the build (page title and description,
  Open Graph text, preview image, README, package description) lead with
  file export and stop promising Google Tasks.
- `docs/self-hosting.md` explains Google's verification and user cap for
  people who enable Google on their own instance.

Out of scope:

- Removing the Google Tasks code: it stays, tested and available to
  self-hosted builds with a Google client ID.
- Google's verification itself.

Privacy impact:

- **Data read / storage / network:** none new. Without a Google client ID
  the official site loads no Google script and contacts no Google origin.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `start-page`: copy, illustration and app preview depend on whether
  Google Tasks is available. The capability is not in `openspec/specs/` yet
  (it comes from the unarchived `redesign-start-and-destination` and
  `announce-to-do-retirement`), so the delta uses ADDED and this change is
  archived after those two.
- `destination-choice`: the destination lead depends on it too.

## Impact

- `src/app/strings.ts`, `src/app/start/StartPage.tsx`,
  `src/app/start/MigrationIllustration.tsx`,
  `src/app/wizard/steps/ChooseLists.tsx` and their tests.
- `index.html`, `scripts/assets/og-image.html`, `public/og-image.png`,
  `README.md`, `package.json`, `docs/self-hosting.md`.
