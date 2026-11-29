# 0012. Dependency policy: proven packages for general problems

- Status: Accepted
- Date: 2026-11-29

## Context

Early code hand-wrote three general-purpose pieces: an HTML-to-text
converter based on regular expressions, time-zone and DST arithmetic on top
of `Intl`, and a non-cryptographic hash for journal keys. Hand-written code
in these areas is a common source of subtle bugs (a DST mistake already
showed up in a test). At the same time every runtime dependency is a
supply-chain risk for an app that holds OAuth access (ADR 0010).

## Decision

- **General problems** — parsing formats (HTML, dates), time zones,
  cryptography, protocol details — use a well-maintained, widely used
  package. Guidelines: actively released within the last year, broad
  adoption (millions of weekly downloads or an official vendor package), a
  permissive licence, few transitive dependencies, no install scripts.
- **Project logic** — mapping rules, the engine, the retry rules of
  ADR 0011, the state machine — is written here and fully tested.
- Write our own code for a general problem only when no package meets the
  bar, or when the package would have to be fought to get the required
  behaviour; record why in the change's design.md.
- Every new dependency is named and justified in an OpenSpec change; the
  pnpm safety settings (ADR 0010) stay on.

Applied now:

| Was hand-written                 | Now                          | Why this package                                   |
| -------------------------------- | ---------------------------- | -------------------------------------------------- |
| Regex HTML → text                | `html-to-text` (htmlparser2) | Real parser, ~30M downloads/week, v10 in 2026      |
| `Intl` offset and DST arithmetic | `@date-fns/tz` (`TZDate`)    | From the date-fns team, ~41M/week, no dependencies |
| cyrb53 journal keys              | `@noble/hashes` SHA-256      | Audited, ~142M/week, no dependencies               |

Kept as our own code: the HTTP client (ky and the Graph SDK cannot express
ADR 0011's "maybe applied" rule without workarounds; the Graph SDK retries
POSTs), the state machine (ADR 0005), the Windows → IANA table (generated
from Unicode CLDR; the `windows-iana` package is unmaintained since 2023),
and recurrence text (`rrule` is unmaintained and uses another format).

## Consequences

- Fewer subtle bugs in parsing and dates; the existing tests now guard the
  packages' behaviour for our cases.
- About 40 KB more JavaScript, mostly htmlparser2.
- Journal keys changed format (`op1-` → `op2-`); no released version used
  the old one.
