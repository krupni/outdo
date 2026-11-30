# Tasks

## 1. Rename

- [x] 1.1 Replace the product name and identifiers (whole words, ADRs excluded); verify `git grep -w -i relist` finds only ADRs, and that tests assert the new file names
- [x] 1.2 Add `PAGES_BASE_PATH` to the deploy workflow and document it in `docs/self-hosting.md`; verify the workflow YAML and a `BASE_PATH=/ pnpm build`

- [x] 1.3 Replace the logo mark with the open "O" and arrow in `LogoMark.tsx` and `public/favicon.svg`; verify the header and favicon in the browser at 28–32 px (ring and arrowhead do not touch)

## 2. Integration check

- [x] 2.1 Run lint, typecheck, tests, build, smoke and `pnpm openspec validate --all --strict`; run the architecture and privacy reviewers on the diff
