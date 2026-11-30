# 0014. Optional cookieless visit statistics

- Status: Accepted
- Date: 2026-11-30
- Amends: [0001](0001-client-only-static-app.md) (no analytics)

## Context

ADR 0001 ruled out analytics. Before a public launch the owner needs to
know whether people find and use OutDo. Task data and accounts must stay
out of any such measurement, and forks must not report to the owner.

## Decision

- The hosted instance counts page views with Cloudflare Web Analytics: no
  cookies, no custom events, no task, list or account data.
- It is opt-in per deployment: the beacon and its two CSP origins exist
  only in production builds made with `VITE_CF_ANALYTICS_TOKEN`. Without a
  token (forks, self-hosting, development) the build is exactly as before.
- Everything else in ADR 0001 stands: no server, database, proxy or error
  tracker of our own.

## Consequences

- The owner sees visits, referrers, countries and devices for the hosted
  site.
- Cloudflare receives page URLs, referrers, user agents and IP addresses
  for page views; the privacy policy says so.
- The copy can no longer say "no analytics"; it says "no cookies, no ads"
  and explains the visit counts.
- Security trade-off: a third-party script without an integrity pin runs on
  every page from the first load, including during a migration (unlike
  Google's sign-in script, which loads only on the Google step). Like any
  page script it could read task titles on screen and the Microsoft token
  cache in `sessionStorage`, and connect to every origin the CSP allows.
  We accept this for the hosted instance and trust Cloudflare as its
  analytics provider; self-hosters opt in or not.
