# Proposal

## Why

The owner needs to know whether people find and use OutDo (visits,
sources, countries) before and after a public launch. Until now the
project ruled out all analytics. A cookieless, aggregate page-view counter
answers the question without tracking people or touching task data.

## What Changes

- **Cloudflare Web Analytics**, loaded only when the deployer sets
  `VITE_CF_ANALYTICS_TOKEN` at build time and only in production builds.
  Forks, self-hosted copies without a token, local development and tests
  load nothing.
- The beacon (`https://static.cloudflareinsights.com/beacon.min.js`)
  reports page views to `https://cloudflareinsights.com`. Both origins are
  added to the CSP **only** in builds with a token.
- No custom events: page views only. Nothing about tasks, lists or
  accounts is ever sent.
- Honest copy: "No tracking" becomes "No cookies, no ads" with a sentence
  about anonymous visit counts; the footer line, the privacy policy,
  README, SECURITY.md and the project rules are updated.
- ADR 0014 records the decision and amends ADR 0001 ("no analytics").

Out of scope:

- Event tracking, funnels, session recording, other analytics providers.
- A consent banner: Cloudflare Web Analytics sets no cookies and builds no
  profiles (not legal advice).

Privacy impact:

- **Data read:** none from users' accounts.
- **New network destinations (only with a token):**
  `static.cloudflareinsights.com` (script), `cloudflareinsights.com`
  (beacon). Cloudflare receives the page URL, referrer, user agent and the
  connecting IP address (from which it derives the country).
- **New storage:** none; no cookies.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `client-only-runtime`: adds "Optional visit statistics". The capability
  is in flight in `scaffold-web-app`; its "No telemetry" requirement and
  first-load scenario are amended in place to allow exactly this.
- In-flight deltas amended in place so they no longer require "no
  analytics": `start-page` "Privacy and cost statements"
  (`redesign-start-and-destination`) and `legal-pages` "Privacy policy page"
  (`add-legal-pages`).

## Impact

`src/app/analytics.ts`, `src/main.tsx`, `src/legal.tsx`, `csp.config.ts`,
`scripts/vite-plugin-csp.ts`, `scripts/smoke.ts`, `src/app/strings.ts`,
`src/app/legal/content.ts`, `.github/workflows/deploy.yml`,
`.env.example`, `src/vite-env.d.ts`, docs, `openspec/config.yaml`,
`AGENTS.md`, `.claude/agents/privacy-reviewer.md`.
