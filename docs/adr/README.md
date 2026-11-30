# Architecture Decision Records

Short records of significant decisions: what we chose, why, and what it
costs. The current picture is in [../architecture.md](../architecture.md).

| #                                                    | Decision                                                | Status                    |
| ---------------------------------------------------- | ------------------------------------------------------- | ------------------------- |
| [0001](0001-client-only-static-app.md)               | Client-only static app, no backend                      | Accepted, amended by 0014 |
| [0002](0002-react-and-vite.md)                       | React + Vite (not Vue, not Next.js)                     | Accepted                  |
| [0003](0003-ports-and-adapters.md)                   | Ports and adapters layering                             | Accepted                  |
| [0004](0004-validate-api-data-with-valibot.md)       | Validate external API data with Valibot                 | Accepted                  |
| [0005](0005-explicit-engine-state-machine.md)        | Explicit engine state machine, no XState                | Accepted                  |
| [0006](0006-no-global-state-library.md)              | No global state library                                 | Accepted                  |
| [0007](0007-typed-provider-errors.md)                | Typed provider errors, centralized retries              | Accepted, amended by 0011 |
| [0008](0008-sequential-run-with-id-journal.md)       | Sequential run with an ID-only journal                  | Accepted, amended by 0011 |
| [0009](0009-biome.md)                                | Biome instead of ESLint + Prettier                      | Accepted                  |
| [0010](0010-supply-chain-hardening.md)               | Supply-chain hardening with pnpm                        | Accepted                  |
| [0011](0011-no-blind-retries-for-writes.md)          | No blind retries for writes                             | Accepted, amended by 0013 |
| [0012](0012-dependency-policy.md)                    | Dependency policy: proven packages for general problems | Accepted                  |
| [0013](0013-graph-json-batching-for-reads.md)        | Graph JSON batching for reads                           | Accepted                  |
| [0014](0014-optional-cookieless-visit-statistics.md) | Optional cookieless visit statistics                    | Accepted                  |

## Adding a record

Copy the template below to `NNNN-short-title.md` with the next number, and
add it to the table. Never rewrite an accepted record: supersede it with a
new one and set the old one's status to `Superseded by NNNN`.

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD

## Context

What forces are at play.

## Decision

What we do.

## Consequences

What becomes easier, what becomes harder.
```
