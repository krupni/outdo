# 0010. Supply-chain hardening with pnpm

- Status: Accepted
- Date: 2026-11-29

## Context

The app holds OAuth access to users' accounts, so a compromised dependency
is the most realistic attack. Malicious npm releases are usually removed
within hours.

## Decision

pnpm 12 with `minimumReleaseAge: 1440` (24 h), `trustPolicy: no-downgrade`,
and an explicit `allowBuilds` allowlist for install scripts. CI installs
with `--frozen-lockfile`; Dependabot proposes updates after a cool-down.
Every new runtime dependency is justified in an OpenSpec change.

## Consequences

- Fresh releases (including urgent fixes) arrive a day later; a single
  package can be excluded deliberately.
- Contributors need pnpm 12 (`npm install --global pnpm@12`).
