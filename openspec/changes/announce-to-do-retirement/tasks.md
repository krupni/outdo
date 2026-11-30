# Tasks

## 1. Copy and notice

- [x] 1.1 Add retirement date, link, notice, headline, lead and the two FAQ entries to `strings.ts`; add `RetirementNotice` with an injectable `now`; verify tests for 30 Nov 2026 (212 days, link, new tab) and 1 Jul 2027 (retired, no countdown)
- [x] 1.2 Show the notice above the hero and the new headline and lead; verify `StartPage.test.tsx` (FAQ answer links to Microsoft's page)

## 2. Graphics

- [x] 2.1 Add `MigrationIllustration` (inline SVG, motion-safe animation, aria-hidden) and `AppPreview` (aria-hidden, inert) to the start page with the new hero background; verify tests that both are hidden from assistive technology and that no `img`/`video` or external URL is used, and check light, dark and 375 px in the browser

## 3. Integration check

- [x] 3.1 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm smoke` and `pnpm openspec validate --all --strict`
