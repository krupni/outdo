# 0001. Client-only static app, no backend

- Status: Accepted
- Date: 2026-11-29

## Context

Migrating tasks means handling OAuth access to two personal accounts and
all task content. Existing migration services require trusting their
servers with both. Both Microsoft Graph and the Google Tasks API accept
cross-origin requests from browsers.

## Decision

Relist is a static bundle. The browser talks to Microsoft and Google
directly. We run no server, database, proxy, analytics or error tracker.
A Content Security Policy limits network access to an explicit allowlist.

## Consequences

- Users can verify the privacy claim by reading the code and the CSP.
- Hosting is free (GitHub Pages) and self-hosting is trivial.
- No refresh tokens for Google (no client secret); long runs may need the
  user to re-authorize.
- No server-side logs: bug reports depend on what users share.
