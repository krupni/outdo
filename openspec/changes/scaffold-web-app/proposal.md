# Proposal

## Why

OutDo has no code yet. Before any migration logic is written we need a
runnable, deployable shell whose privacy guarantees are enforced by the build
itself (static bundle, locked-down Content Security Policy, no third-party
requests), so that every later change inherits them instead of re-arguing them.

## What Changes

- Create a Vite 8 + React 19 + TypeScript 7 (strict) single-page app managed
  with pnpm on Node 24 LTS, with the React Compiler enabled. Development runs
  locally with Node (no Docker).
- Harden the dependency supply chain: pnpm only installs package versions
  that have been public for at least a day, and only allowlisted packages
  may run install scripts.
- Add Tailwind CSS and shadcn/ui with light/dark theme support and a base
  layout (header, main area for a step-by-step wizard, footer with a privacy
  statement and a link to the source code).
- Add a Content Security Policy that only allows the app's own origin until
  later changes explicitly add Microsoft and Google endpoints.
- Ship without web fonts, analytics, error trackers or any CDN assets.
- Add quality tooling: Biome (lint + format in one tool), Vitest with
  Testing Library, a `typecheck` script, and the OpenSpec CLI as a dev
  dependency.
- Add GitHub Actions: CI (lint, typecheck, test, build, `openspec validate`)
  on every pull request, and deploy of the static build to GitHub Pages from
  `main`.
- Add community files: code of conduct, security policy, issue and pull
  request templates.

Out of scope:

- Any Microsoft or Google sign-in, API access or migration logic (covered by
  `add-todo-to-google-tasks-migration`).
- Internationalization (UI is English-only for now; strings are kept in one
  place so i18n can be added later).
- End-to-end browser tests (Playwright) — added once there is a flow to test.
- Docker images for development or self-hosting (can be proposed later as a
  separate change).

Privacy impact: none negative. No user data is read, no network destination
is added, nothing is stored. The change establishes the CSP and the
"no third-party requests" baseline.

## Capabilities

### New Capabilities

- `client-only-runtime`: the guarantees that the app runs as a static bundle
  in the browser, talks only to an explicit allowlist of origins, loads no
  third-party assets, and collects no telemetry.

### Modified Capabilities

None.

## Impact

- New files: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`,
  `.nvmrc`, `biome.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`,
  `src/**`, `components.json`,
  `.github/workflows/*.yml`, `.github/ISSUE_TEMPLATE/*`,
  `CODE_OF_CONDUCT.md`, `SECURITY.md`.
- New dependencies: react, react-dom, vite, @vitejs/plugin-react, React
  Compiler, typescript, tailwindcss, shadcn/ui building blocks (radix
  primitives, class-variance-authority, clsx, tailwind-merge, lucide-react),
  vitest, @testing-library/react, @biomejs/biome, @fission-ai/openspec.
- Hosting: GitHub Pages for the repository.

> Note (later): the hosted site may count page views without cookies
> (Cloudflare Web Analytics, ADR 0014, `add-visit-analytics`).
