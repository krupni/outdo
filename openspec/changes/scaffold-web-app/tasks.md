# Tasks

## 1. Project setup

- [x] 1.1 Create the Vite 8 React TypeScript app with pnpm on Node 24 LTS (`.nvmrc`, `engines`, `packageManager`), TypeScript 7 with `strict` and `noUncheckedIndexedAccess`; verify `pnpm dev` serves the default page, `pnpm build` and `pnpm typecheck` succeed, and record any version fallback in the README
- [x] 1.2 Add `pnpm-workspace.yaml` with `minimumReleaseAge: 1440`, an `allowBuilds` allowlist and `trustPolicy: no-downgrade`; verify `pnpm install` succeeds and fails when a dependency with an unreviewed build script is added
- [x] 1.3 Enable the React Compiler through the documented `@vitejs/plugin-react` integration; verify the build succeeds and React DevTools shows components as compiler-optimized
- [x] 1.4 Add `@/` path alias in `tsconfig` and `vite.config.ts`, create `src/app`, `src/core`, `src/providers`, `src/lib`; verify an `@/lib` import compiles
- [x] 1.5 Add `@fission-ai/openspec` as a dev dependency with an `openspec` script; verify `pnpm openspec validate --all` passes

## 2. Styling and UI kit

- [x] 2.1 Install Tailwind CSS v4 with `@tailwindcss/vite` and a self-hosted font (no CDN); verify a utility class renders in the dev server
- [x] 2.2 Run `shadcn init` and add `button`, `card`, `checkbox`, `progress`, `alert`, `badge`, `separator`, `dropdown-menu`; verify components render in a temporary demo and remove the demo
- [x] 2.3 Add theme provider with light/dark/system toggle persisted in `localStorage`; verify with a Testing Library test that toggling sets the `dark` class
- [x] 2.4 Build the app shell: header (name, theme toggle), main area with an empty wizard stepper, footer with privacy statement and source link; verify with a test that the privacy statement and link are present

## 3. Lint, format and tests

- [x] 3.1 Add Biome (`biome.json`: recommended + React rules, `noFloatingPromises`, `useSortedClasses`) with `lint` and `format` scripts; verify `pnpm lint` passes on the codebase
- [x] 3.2 Add a Biome `noRestrictedImports` override forbidding `react` in `src/core` and `src/providers`; verify lint fails on a deliberate violation and passes after removing it
- [x] 3.3 Configure Vitest with jsdom for `src/app` and node for `src/core`; verify `pnpm test` passes

## 4. Privacy enforcement

- [x] 4.1 Add `csp.config.ts` and a Vite plugin that writes the CSP meta tag into `index.html` with only `'self'`; verify `dist/index.html` contains the expected policy
- [x] 4.2 Configure the production build to emit no inline scripts; verify `pnpm preview` loads the app with no CSP violations in the console
- [x] 4.3 Add a smoke test script that serves `dist/` and asserts all first-load requests are same-origin; verify it passes locally

## 5. CI/CD and community files

- [ ] 5.1 Add `.github/workflows/ci.yml` (frozen-lockfile install, lint, typecheck, test, build, `openspec validate --all --strict`, smoke test); verify it passes on a pull request
- [ ] 5.2 Add `.github/workflows/deploy.yml` publishing to GitHub Pages with the correct `base`; verify the deployed URL renders the shell
- [ ] 5.3 Add `.github/dependabot.yml` (npm and GitHub Actions, weekly, grouped); verify GitHub lists it under Insights → Dependency graph
- [ ] 5.4 Add `CODE_OF_CONDUCT.md` (Contributor Covenant), `SECURITY.md` (reporting, CSP limits, supply-chain policy), issue templates (bug, feature) and a PR template that asks for the OpenSpec change name; verify they appear in the GitHub UI
- [x] 5.5 Update `README.md` with local setup (Node 24 via a version manager, pnpm 12, `pnpm install`, `pnpm dev`) and all scripts; verify the commands run as written on a clean clone

## Workflow follow-up

- Archive the change with `openspec archive scaffold-web-app` after it is merged.
