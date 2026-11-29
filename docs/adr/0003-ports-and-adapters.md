# 0003. Ports and adapters layering

- Status: Accepted
- Date: 2026-11-29

## Context

The core value of Relist is the mapping and migration logic. It must be
testable without browsers, network or real accounts, and survive changes
in Microsoft's and Google's APIs or in the UI framework.

## Decision

Four layers with dependencies pointing inwards: domain (pure mapping),
engine (plan and run, talks only to ports), adapters (Graph, Google Tasks,
storage, auth), UI (React). Adapters are wired into the engine manually in
`src/app/composition.ts`; tests wire in-memory fakes. Biome
`noRestrictedImports` overrides enforce the rule.

## Consequences

- Domain and engine are tested with plain unit tests.
- Swapping or adding a provider touches only `src/providers`.
- A little more ceremony: interfaces in `ports.ts` and DTO → domain
  conversion in every adapter.
