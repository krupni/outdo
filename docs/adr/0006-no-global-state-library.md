# 0006. No global state library

- Status: Accepted
- Date: 2026-11-29

## Context

Most application state (lists, plan, progress) belongs to the migration
engine. The UI adds only small local state (selections, open dialogs).

## Decision

The engine session exposes `subscribe()` and `getSnapshot()`; React reads it
with `useSyncExternalStore` through a `useMigration()` hook. Everything else
is component state. No Redux, Zustand or TanStack Query.

## Consequences

- One source of truth, outside React, testable without rendering.
- Fewer dependencies.
- If cross-component UI state grows a lot, revisit with a new ADR.
