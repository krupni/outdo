# Design

## Decisions

- **Loader** `src/app/analytics.ts`: `startAnalytics({ token, production,
  doc })` appends one `<script defer>` with
  `src="https://static.cloudflareinsights.com/beacon.min.js"` and
  `data-cf-beacon='{"token":"…"}'` when `production` is true and the token
  is 32 hex characters; otherwise it does nothing. Called from `main.tsx`
  and `legal.tsx` (the legal pages must not import `composition.ts`, which
  loads MSAL). A DOM helper with no adapters, so it lives in `src/app`.
- **CSP follows the token:** `buildCsp(origins, { analytics })` adds
  `analyticsOrigins`; the Vite CSP plugin reads the token from the
  resolved env (`config.env`), so a build without a token keeps today's
  policy exactly.
- **Smoke test:** requests to Cloudflare are answered locally with 204
  (no real traffic from CI) and accepted only when the built CSP allows
  them; every other third-party request still fails the test.
- **Deploy:** the workflow passes `vars.VITE_CF_ANALYTICS_TOKEN`.
- **Why Cloudflare Web Analytics:** free, unlimited sites, no cookies, no
  fingerprinting for tracking, no account data needed. Trade-off: no custom
  events (accepted: page views only).

### External endpoints

- `GET https://static.cloudflareinsights.com/beacon.min.js` (script)
- `POST https://cloudflareinsights.com/cdn-cgi/rum` (page-view beacon)

Only in builds with a token. No OAuth scopes.

## Risks / Trade-offs

- [Contradicts the old "no analytics" promise] → ADR 0014, updated rules
  and copy say exactly what is collected; self-hosters get nothing unless
  they opt in.
- [A third-party script in the page, without an integrity pin] → it has
  full page access: it could read task titles on screen and the Microsoft
  token cache in `sessionStorage`, and connect to every origin the CSP
  allows. Mitigation is limited to: only Cloudflare's beacon, only with a
  token, exact origins in the CSP; SECURITY.md and ADR 0014 state the risk.
