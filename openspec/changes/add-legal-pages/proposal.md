# Proposal

## Why

Publishing OutDo, and passing Google's OAuth review later, needs a privacy
policy and terms of service at stable public URLs, linked from the site.
They should be short and plain, and only say what the app really does.

## What Changes

- Two static pages, `/privacy.html` and `/terms.html`, in the same shell as
  the app (header, footer, theme).
- **Privacy policy:** what OutDo accesses (Microsoft To Do read-only, Google
  Tasks and email), that data goes only between the browser and
  Microsoft/Google, what stays in the browser (session tokens, anonymous
  resume IDs, theme), no cookies/analytics/ads, how to revoke access, the
  Google API Services User Data Policy (Limited Use) statement, contact.
- **Terms of service:** free and open source (MIT), provided as is, the
  user's responsibility for their accounts and data, no affiliation with
  Microsoft or Google, contact.
- The footer on every page links **Privacy**, **Terms** and **Source code**;
  the header logo links to the start page.

Out of scope:

- Cookie banners (there are no cookies to consent to), legal review,
  translations, an imprint.

Privacy impact:

- **Data read / storage:** none new.
- **Network:** none. The legal pages load no adapters and make no requests
  beyond the app's own files; links to Microsoft and Google pages are
  user navigations.

## Capabilities

### New Capabilities

- `legal-pages`: the privacy policy and terms of service pages and their
  links.

### Modified Capabilities

None.

## Impact

`privacy.html`, `terms.html`, `src/legal.tsx`, `src/app/legal/*`,
`src/app/layout/AppShell.tsx`, `vite.config.ts` (two inputs), README.

> Note (later): the hosted site may count page views without cookies
> (Cloudflare Web Analytics, ADR 0014, `add-visit-analytics`).
