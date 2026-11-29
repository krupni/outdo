# 0011. No blind retries for writes

- Status: Accepted
- Date: 2026-11-29
- Amends: [0007](0007-typed-provider-errors.md) (retry rules for writes), [0008](0008-sequential-run-with-id-journal.md) (journal values)

## Context

ADR 0007 put all retries in the shared HTTP client. For a create request
that fails with a network error, a timeout or a 5xx, the server may have
applied it anyway; retrying it blindly creates a duplicate task. The same
happens when the tab is closed after Google created a task but before the
journal recorded its id. An engine review found both gaps before any
adapter was written.

## Decision

- **Reads** (GET) may be retried by the HTTP client for any transient error.
- **Writes** (create list, create task) are retried by the HTTP client only
  when the failure certainly was not applied: 429 and 403
  `rateLimitExceeded`. When it gives up it throws `throttled`.
- A write failure that **may have been applied** (network error, timeout,
  5xx) is thrown at once as `transient`. The engine then looks the item up
  (`listTasksUpdatedSince`, matching title, notes and parent that no other
  operation claimed) and only creates it again if it is not found. After a
  few such attempts, or if the lookup fails, the run pauses as `offline`.
- Before each create the journal marks the key `pending:<epoch ms>`; after
  success it holds the Google id. A pending key found later (e.g. after a
  reload) triggers the same lookup before creating. The marker is a
  timestamp, still free of task content.
- A final `throttled` (quota used up) pauses the run as `rateLimited`
  instead of failing every remaining item.

## Consequences

- No duplicates from retries, lost responses or closed tabs, for tasks and
  subtasks.
- Lists have no lookup by creation time: a list whose create response was
  lost can still be created twice (rare; visible to the user, no data loss).
- One extra read request per ambiguous failure.
