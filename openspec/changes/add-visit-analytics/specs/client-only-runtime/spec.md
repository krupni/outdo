# Spec Delta

## Purpose

Guarantees that OutDo runs entirely in the user's browser as a static
bundle, talks only to an explicit allowlist of origins, and never sends
user data anywhere else.

## ADDED Requirements

### Requirement: Optional visit statistics
When, and only when, the build is configured with a Cloudflare Web Analytics
token, production pages SHALL load Cloudflare's beacon to count page views.
The beacon SHALL set no cookies, and the app SHALL send it no task, list or
account data and no custom events. Without a token, no analytics code or
origin SHALL be present in the build.

#### Scenario: Build without a token
- **WHEN** the production build has no `VITE_CF_ANALYTICS_TOKEN`
- **THEN** the CSP contains no Cloudflare origin and the first load requests only the app's own origin

#### Scenario: Build with a token
- **WHEN** the production build has a token
- **THEN** the CSP allows `https://static.cloudflareinsights.com` for scripts and `https://cloudflareinsights.com` for connections, and the page loads the beacon with that token

#### Scenario: Development and tests
- **WHEN** the app runs in development or tests
- **THEN** the beacon is not loaded, even with a token
