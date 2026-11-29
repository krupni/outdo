# 0007. Typed provider errors, centralized retries

- Status: Accepted; retry rules for writes amended by [0011](0011-no-blind-retries-for-writes.md)
- Date: 2026-11-29

## Context

Two APIs signal throttling, expired tokens and failures differently
(Graph 429 with `Retry-After`, Google 403 `rateLimitExceeded`, 401s,
network errors).

## Decision

Adapters translate every failure into `ProviderError` with
`kind: 'auth' | 'throttled' | 'transient' | 'permanent'`. A shared HTTP
client (thin `fetch` wrapper, no axios) applies backoff with jitter and
honors `Retry-After`. The engine maps a final failure to a run outcome
(`needsReauth`, item failed, run failed).

## Consequences

- Retry logic exists once and is tested once.
- The engine never parses HTTP; adapters never decide run flow.
