# Proposal

## Why

Visitors have no direct way to reach the author with a question or an
idea: the legal pages point only to GitHub issues, which many users do not
have an account for, and nothing on the site says who made it.

## What Changes

- The start page ends with a short "Questions or ideas?" block: an email
  link to the contact address and a link to the author's website, which
  lists all other contacts.
- The footer on every page says "Made by <author site>" with a link.
- The privacy policy and terms list the contact email next to GitHub
  issues.
- The contact email and the author's website come from build-time
  variables (`VITE_CONTACT_EMAIL`, `VITE_AUTHOR_URL`), defaulting to the
  official ones (`contact@krupni.com`, `https://krupni.com`), so
  self-hosted copies can show their own.

Out of scope:

- A contact form (it would need a server).

Privacy impact:

- **Data read / storage / network:** none. Both are plain links: a
  `mailto:` link opens the visitor's mail app, the website link is a
  normal navigation. No new origin is contacted by the page, CSP unchanged.

## Capabilities

### New Capabilities

- `site-contact`: the author link and how to get in touch.

### Modified Capabilities

None.

## Impact

- `src/app/config.ts`, `src/app/strings.ts`, `src/app/layout/AppShell.tsx`,
  `src/app/start/StartPage.tsx`, `src/app/legal/{content,LegalPage}.ts(x)`
  and their tests; `src/vite-env.d.ts`; `docs/self-hosting.md`.
