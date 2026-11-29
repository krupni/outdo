# 0005. Explicit engine state machine, no XState

- Status: Accepted
- Date: 2026-11-29

## Context

A run can be paused, cancelled, interrupted by token expiry, retried and
resumed after reload. Scattered boolean flags make illegal combinations
possible.

## Decision

Engine states are a TypeScript discriminated union. A pure
`transition(state, event)` function is the only way to change state; side
effects run in the session based on the new state.

## Consequences

- Every transition is unit-tested; impossible states cannot be expressed.
- No dependency or new concepts to learn, unlike XState.
- No visual statechart tooling; the diagram lives in architecture.md.
