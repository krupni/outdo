# 0009. Biome instead of ESLint + Prettier

- Status: Accepted
- Date: 2026-11-29

## Context

We want one fast tool for linting and formatting, with Tailwind class
sorting and import-restriction rules. Type-aware ESLint depends on the
TypeScript JS API that TypeScript 7.0 does not expose yet.

## Decision

Biome checks and formats the codebase (`pnpm lint`, `pnpm format`),
including `noFloatingPromises` and the layer import rules.

## Consequences

- One config file, near-instant runs.
- Some type-aware rules are approximate; strict TypeScript and tests cover
  the gap. ESLint or Oxlint can be reconsidered in a new ADR.
