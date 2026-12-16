# Design

## Context

Empty repository with OpenSpec initialized. Constraints come from
`openspec/config.yaml` (client-only, no backend, no telemetry, self-hostable).
Requirements are in `specs/client-only-runtime/spec.md`.

External API endpoints and OAuth scopes used by this change: **none**.

## Goals / Non-Goals

**Goals:**

- A folder layout that keeps migration logic independent of React, so it can
  be unit-tested without a DOM and reused (for example by a future CLI).
- Privacy guarantees enforced mechanically (CSP, CI checks), not only by
  convention.
- Zero-cost hosting on GitHub Pages, plus easy self-hosting.

**Non-Goals:**

- Server-side rendering, routing libraries, global state libraries. The app is
  a single wizard screen; React state is enough for now.

## Decisions

### React over Vue

shadcn/ui is built for React; the Vue port (shadcn-vue) is a community
project that trails it. Microsoft ships an official React wrapper for its auth
library (`@azure/msal-react`). React also has the largest pool of potential
open-source contributors. Vue would work, but every one of these points would
be a small tax.

### Vite SPA over Next.js

There is no server and nothing to render on a server. Next.js static export
would add a framework whose main features we cannot use. Vite gives a plain
static `dist/` with a configurable `base` path for GitHub Pages.

### Tailwind CSS v4 + shadcn/ui

Tailwind v4 via the `@tailwindcss/vite` plugin (no PostCSS config).
shadcn/ui components are copied into `src/components/ui/` and owned by the
repo, so there is no runtime UI dependency to audit beyond Radix primitives.
Theme tokens live in `src/index.css`; dark mode uses the `class` strategy with
a toggle that respects `prefers-color-scheme` by default; the saved theme is
applied before first paint by a tiny external `public/theme-init.js` (inline
scripts are blocked by the CSP). shadcn/ui uses the Radix base and the "Nova"
preset. The Geist font is bundled from npm (`@fontsource-variable/geist`) and
served from our own origin — never from Google Fonts or another CDN.

### Folder layout

```
src/
  app/            # React shell: layout, wizard steps, theme
  components/ui/  # shadcn/ui components (generated, owned by repo)
  core/           # framework-agnostic TypeScript: models, mapping, engine
  providers/      # API clients: microsoft/, google/ (added later)
  lib/            # small shared utilities (cn(), etc.)
```

A Biome `noRestrictedImports` rule (scoped via `overrides`) forbids `react`
imports inside `src/core/` and `src/providers/`.

### CSP as a `<meta>` tag

GitHub Pages cannot set response headers, so the policy is a
`<meta http-equiv="Content-Security-Policy">` in `index.html`. Vite injects
inline module preload code in dev only; production build is configured to
emit no inline scripts so `script-src 'self'` holds. `frame-ancestors` cannot
be set via meta; that is accepted (documented in `SECURITY.md`).

The allowlist is kept in one file (`csp.config.ts`) and written into
`index.html` by a tiny Vite plugin (`scripts/vite-plugin-csp.ts`, build only),
so later changes add origins in one place and reviewers see the diff clearly.
The plugin also fails the build if `index.html` contains an inline script.

`style-src` additionally allows `'unsafe-inline'`: Radix UI (through
`react-remove-scroll`) injects a `<style>` element when a menu opens, and the
smoke test showed the strict policy blocks it. Inline CSS cannot execute code
or send data, so the risk is small; `script-src` stays strictly `'self'`.

The smoke test (`pnpm smoke`) serves `dist/` with `vite preview` and drives
the locally installed Chrome through `playwright-core` (no browser download):
it fails on any non-same-origin request, CSP violation or console error.

### Local development, no Docker

Contributors install Node 24 LTS (via any version manager: fnm, mise, nvm)
and pnpm 12 (`npm install --global pnpm@12`; Corepack and pnpm 10's
self-switching cannot run pnpm 12's native binaries). All dependencies are
project-local. Docker
was considered and rejected for development: editors need `node_modules` on
the host for TypeScript IntelliSense, file watching through macOS bind
mounts slows hot reload, and AI agents run `pnpm` commands on the host.
`pnpm preview` serves the production build locally for CSP checks.

### Versions

Current majors at the time of writing; exact versions are fixed by
`pnpm-lock.yaml`:

- **Node 24 LTS** pinned in `.nvmrc` (used by CI); `engines` allows
  `>=22.12` (Vite 8's minimum) so contributors on Node 22 LTS are not
  blocked. **pnpm 12** pinned via `packageManager`.
  *Update (2026-12):* moved to Node 26 LTS. `engines` is now `>=26` and
  follows the `.nvmrc` major, because `@types/node` does (see
  `.github/dependabot.yml`): an older runtime would accept code that
  type-checks against Node 26 APIs but fails at run time. Contributors on
  Node 24 get pnpm's unsupported-engine warning.
- **Vite 8** (Rolldown bundler) with `@vitejs/plugin-react`.
- **TypeScript 7** (native compiler) for `pnpm typecheck` (`tsc --noEmit`).
  Vite transpiles TS itself, so only type checking depends on it. If a tool
  we need still requires the TypeScript 6 JavaScript API, we pin TS 6 for
  that tool and note it in the README.
- **React 19** with the **React Compiler** enabled through the integration
  documented for the installed `@vitejs/plugin-react` version, so manual
  `useMemo`/`useCallback` is unnecessary.
- **Tailwind CSS v4**, **Vitest** (current major).

### Lint and format: Biome

One tool, one config (`biome.json`), one fast binary for both linting and
formatting — the closest thing to `ruff`/`gofmt` in this ecosystem.
Enabled: recommended rules, React/hooks rules, `noFloatingPromises` and
other type-informed rules Biome offers, `useSortedClasses` for Tailwind
class order, and `noRestrictedImports` for the layering rule above.
`pnpm lint` runs `biome check`, `pnpm format` runs `biome check --write`.

The async migration engine is where floating promises would hurt; Biome's
type inference is approximate, so engine code also relies on strict
TypeScript and unit tests rather than on the linter alone.

### Testing

Vitest + jsdom + Testing Library for UI; `src/core` tests run in the node
environment. `@fission-ai/openspec` is a dev dependency so
`pnpm openspec validate --all` works in CI and for contributors.

### Supply-chain hardening

The app holds OAuth access to users' accounts, so a compromised dependency
is the main realistic threat. In `pnpm-workspace.yaml`:

- `minimumReleaseAge: 1440` — never install a version published less than
  24 hours ago (most malicious releases are pulled within hours).
- `allowBuilds` — explicit allowlist of packages permitted to run
  install scripts; with `strictDepBuilds` (default) an unreviewed build script fails the install.
- `trustPolicy: no-downgrade` — fail if a package version has weaker publishing provenance than earlier releases (a common sign of a hijacked account).
- CI installs with `--frozen-lockfile`; Dependabot (or Renovate) proposes
  updates as reviewable PRs, grouped weekly.
- Keep runtime dependencies few: every new one is listed in its change's
  `design.md`.

### CI/CD

- `ci.yml` on pull requests and pushes: install (frozen lockfile), lint,
  typecheck, test,
  build, `openspec validate --all --strict`, and a check that the built
  `index.html` contains the CSP meta tag.
- `deploy.yml` on push to `main`: build with `base: /<repo>/` and publish with
  the official `actions/deploy-pages` action.

### Alternatives considered

- **ESLint + Prettier**: the most complete rule set (full type-aware rules
  via `typescript-eslint`), but two tools, slower, more config, and
  type-aware linting depends on the TypeScript JS API that TypeScript 7.0
  does not yet expose. Fallback if Biome proves insufficient.
- **Oxlint + Oxfmt**: fastest and from the Vite team, but type-aware linting
  was still alpha when this was written. Worth re-evaluating later.
- **Docker for development**: rejected, see "Local development".
- **Bun as package manager**: fast and growing, but pnpm's strict isolation
  and install-script controls fit the security goals better.
- **Cloudflare Pages / Netlify**: also fine; GitHub Pages keeps everything in
  one place for an open-source repo.

## Risks / Trade-offs

- [Meta-tag CSP is weaker than a header (no `frame-ancestors`, no
  report-uri)] → Document it; self-hosters can add the header on their
  server. The app holds no secrets of its own, so clickjacking risk is low.
- [shadcn/ui components are copied code and drift from upstream] → Accepted;
  updates are pulled deliberately with the shadcn CLI.
- [Vite may emit inline scripts in some configurations, breaking CSP] → CI
  builds and serves the bundle and fails if the CSP blocks anything on load
  (smoke test).
- [TypeScript 7 or Vite 8 incompatibility in a plugin (shadcn CLI, React
  Compiler, Vitest)] → Check during task 1.1; fall back to the previous major
  for that piece only and record it in the README.
- [Biome misses a bug class ESLint would catch] → Strict TS, unit tests on
  all engine code; switch to ESLint if a real gap appears.
- [A security fix is delayed 24 h by `minimumReleaseAge`] → Acceptable for
  a static app; a maintainer can exclude a single package when urgent.

## Migration Plan

Not applicable (first deployable version). Rollback is reverting the merge;
GitHub Pages redeploys the previous build.
