# Spec Delta

## Purpose

Guarantees that OutDo runs entirely in the user's browser as a static bundle,
talks only to an explicit allowlist of origins, and never sends user data or
telemetry to anyone else.

## ADDED Requirements

### Requirement: Static bundle without a backend
The app SHALL be delivered as static files (HTML, JS, CSS, images) that work
when served by any static file host. The app SHALL NOT depend on a server
component operated by the project.

#### Scenario: Served from a static host
- **WHEN** the production build output is served by a plain static file server
- **THEN** the app loads and renders its first screen without errors

#### Scenario: Served from a sub-path
- **WHEN** the build is served from a repository sub-path such as `/outdo/` on GitHub Pages
- **THEN** all assets resolve and the app renders its first screen

### Requirement: Network allowlist enforced by Content Security Policy
The app SHALL declare a Content Security Policy whose `connect-src`,
`script-src`, `frame-src`, `img-src`, `style-src` and `font-src` allow only
the app's own origin plus origins explicitly added by an accepted change.

#### Scenario: Request to a non-allowlisted origin
- **WHEN** code running in the app attempts to fetch a URL on an origin that is not in the allowlist
- **THEN** the browser blocks the request

#### Scenario: Baseline allowlist
- **WHEN** only this change is applied
- **THEN** the allowlist contains only the app's own origin

### Requirement: No third-party assets
The app SHALL NOT load fonts, stylesheets, scripts or images from third-party
origins, except identity-provider scripts and the optional visit-statistics
beacon explicitly allowed by an accepted change.

#### Scenario: First load network activity
- **WHEN** a user opens the app for the first time and has not signed in to any provider
- **THEN** every network request made by the page targets the app's own origin, or the visit-statistics origins when the build enables them

### Requirement: No telemetry
The app SHALL NOT collect usage metrics, error reports or any other telemetry,
and SHALL NOT include tracking code, except the opt-in cookieless page-view
counter of the "Optional visit statistics" requirement.

#### Scenario: Error in the app
- **WHEN** an unexpected error occurs in the app
- **THEN** the error is shown to the user locally and is not sent to any remote service

### Requirement: Visible privacy statement
Every screen SHALL show a short statement that data is processed only in the
browser, with a link to the public source code.

#### Scenario: Privacy statement on the first screen
- **WHEN** the user opens the app
- **THEN** the page shows the privacy statement and a working link to the source repository
