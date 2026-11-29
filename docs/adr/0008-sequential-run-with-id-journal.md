# 0008. Sequential run with an ID-only journal

- Status: Accepted; journal values amended by [0011](0011-no-blind-retries-for-writes.md)
- Date: 2026-11-29

## Context

Each source item must be created exactly once in Google Tasks, even across
retries, pauses and page reloads. Google inserts tasks at the top unless
`previous` is given, so order depends on creation order. The work is
network-bound.

## Decision

Run operations sequentially on the main thread (no Web Worker), paced for
Google's rate limits. A `JournalStore` (localStorage) maps a stable
operation key to the created Google ID, written right after each success.
The journal stores opaque IDs only, never titles or notes.

## Consequences

- Simple exactly-once and ordering guarantees.
- Slower than parallel writes; acceptable for typical accounts (minutes).
- The tab must stay open; the UI warns before closing.
