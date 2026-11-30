# Tasks

## 1. Decision and rules

- [x] 1.1 Add ADR 0014 (amends 0001), update `openspec/config.yaml`, `AGENTS.md`, `.claude/agents/privacy-reviewer.md`, and amend the `scaffold-web-app` client-only-runtime delta ("No telemetry", first-load scenario); verify `pnpm openspec validate --all --strict`

## 2. Code

- [x] 2.1 `src/app/analytics.ts` with unit tests (no token, bad token, dev, prod with token → one deferred script with the token), called from `main.tsx` and `legal.tsx`; env typing and `.env.example`
- [x] 2.2 `buildCsp(..., { analytics })` and the plugin reading the token; verify `scripts/csp.test.ts` for both cases
- [x] 2.3 Smoke test: new footer text, Cloudflare requests stubbed and allowed only with the analytics CSP; verify `pnpm build && pnpm smoke` without a token

## 3. Copy and docs

- [x] 3.1 Start page trust item, footer line, privacy policy section, README, SECURITY.md, docs/self-hosting.md, deploy workflow variable; verify tests and a privacy review of the claims

## 4. Integration check

- [x] 4.1 Lint, typecheck, tests, build, smoke, OpenSpec validate; a build with a dummy token has the two Cloudflare origins in its CSP and a build without has none

## Workflow follow-up

- Archive `scaffold-web-app` first (it creates the `client-only-runtime` spec this change adds to), then `add-legal-pages` and `redesign-start-and-destination`, then this change.
