# Tasks

## 1. Pages

- [x] 1.1 Add `content.ts` (privacy and terms sections), `LegalPage.tsx`, `src/legal.tsx`, `privacy.html`, `terms.html` and the two Vite inputs; verify component tests for both pages (date, Limited Use link, MIT, no affiliation)
- [x] 1.2 Footer links (Privacy · Terms · Source code) and a home link on the header logo; verify `App.test.tsx` finds both links with base-path URLs

## 2. Integration check

- [x] 2.1 `pnpm build` emits `privacy.html` and `terms.html` with the CSP meta tag; smoke test still passes; lint, typecheck, tests, `pnpm openspec validate --all --strict`; check both pages in the browser
