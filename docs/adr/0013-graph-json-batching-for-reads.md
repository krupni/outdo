# 0013. Graph JSON batching for reads

- Status: Accepted
- Date: 2026-11-30
- Amends: [0011](0011-no-blind-retries-for-writes.md) (retry rules follow idempotency, not the HTTP method)

## Context

Reading a list whose tasks Graph will not expand cost two requests per task,
one after another: about 200 round trips for 100 tasks. Microsoft Graph's
documented answer is JSON batching: `POST /v1.0/$batch` carries up to 20
requests and returns all responses at once. Graph runs up to 4 of them in
parallel, and Outlook-backed APIs (To Do included) allow 4 concurrent
requests per mailbox.

The HTTP client so far treated every POST as a write (ADR 0011): a POST
that might have been applied is never retried blindly. A `$batch` POST that
contains only GET sub-requests changes nothing on the server, so that rule
would make reads needlessly fragile.

## Decision

- The HTTP client gets a `getBatch` call. It sends `POST {base}/$batch`
  whose sub-requests are hard-coded to GET, with the same path encoding and
  origin checks as `get`, and it parses the response with Valibot.
- Retry rules depend on whether a request is **idempotent**, not on its
  method. GET and GET-only batches are idempotent and are retried like
  reads. Other POSTs keep ADR 0011's write rules.
- Sub-responses that are throttled (429, or 503 with `Retry-After`) are
  resent on their own after the longest `Retry-After`. Those waits count
  against the same throttle budget as a single request. Other sub-response
  statuses go back to the adapter.
- `ReadOnlyHttp` includes `getBatch`. The Microsoft reader still cannot
  express a write.
- The Microsoft reader keeps at most 4 requests in flight and counts a batch
  as 4.

## Consequences

- About one round trip per 20 tasks instead of two per task when Graph will
  not expand. No new origin: `$batch` is on `graph.microsoft.com`.
- A POST now goes to Microsoft. The read-only guarantee is still enforced
  twice: by the type (`ReadOnlyHttp`, GET-only sub-requests) and by the
  `Tasks.Read` scope. Tests assert that every batch holds only GETs.
- A batch takes all 4 concurrency slots, so nothing else runs beside it.
  That is slower than an ideal scheduler but never exceeds the mailbox limit.
