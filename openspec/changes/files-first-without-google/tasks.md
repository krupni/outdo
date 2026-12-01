# Tasks

## 1. Start page

- [x] 1.1 Files-only variants (start page and the list picker's destination lead) in `strings.ts`; `StartPage` and `MigrationIllustration` pick them when Google is unavailable; verify `StartPage` tests for both builds (lead text, no Google target in the illustration, Google still listed as not available)

## 2. Static texts

- [x] 2.1 `index.html` title/description/Open Graph text, preview image source and PNG (`pnpm assets`), README top and status, `package.json` description, `docs/self-hosting.md` note on Google verification; verify by reading the built HTML and the image

## 3. Integration check

- [x] 3.1 Lint, typecheck, tests, build, smoke, `pnpm openspec validate --all --strict`
