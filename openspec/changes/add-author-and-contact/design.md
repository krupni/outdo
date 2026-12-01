# Design

## Context

The site has no server, so contact means links. `SOURCE_URL` already comes
from `VITE_SOURCE_URL` with the official repository as default.

## Decisions

### Same pattern as the source link

`src/app/config.ts` exports `CONTACT_EMAIL` (`VITE_CONTACT_EMAIL`, default
`contact@krupni.com`), `AUTHOR_URL` (`VITE_AUTHOR_URL`, default
`https://krupni.com`; any value that is not an absolute http(s) URL falls
back to it) and `AUTHOR_NAME` (the host name of `AUTHOR_URL`,
used as link text).

### Where it shows

- Start page: a section after the FAQ with two buttons, "Write an email"
  (`mailto:`) and "Visit <host>" (external link, `rel="noreferrer"`).
- Footer: "Made by <host>" in the second row, before the fine print.
- Legal pages: the contact section gets a `contact` link token, resolved
  like the existing `issues` token, to `mailto:` with the address as label.

### External API endpoints and OAuth scopes

None. Links only; the CSP is unchanged.

## Risks / Trade-offs

- A public email address attracts spam; the address is already public in
  SECURITY.md and the Code of Conduct.
