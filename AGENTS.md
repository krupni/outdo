# Agent instructions

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot, …)
working in this repository. Humans: see [CONTRIBUTING.md](CONTRIBUTING.md).

## What this project is

Relist migrates Microsoft To Do data to Google Tasks **entirely in the
browser**. Read `openspec/config.yaml` before planning anything — its
constraints (no backend, no telemetry, CSP allowlist, read-only Microsoft
access, tokens only for the session) are non-negotiable.

## Spec-driven workflow (OpenSpec)

- `openspec/specs/` — how the system behaves today (source of truth).
- `openspec/changes/<name>/` — planned changes: `proposal.md`, spec deltas,
  `design.md`, `tasks.md`.
- Flow: propose → review/merge the proposal → apply (implement tasks, tick
  checkboxes) → archive (merges deltas into `openspec/specs/`).

Rules:

- Do not implement behavior that is not described in an accepted change. If
  the request needs new behavior, propose a change first
  (`openspec-propose` skill) and stop for review.
- When implementing, work through `tasks.md` in order and tick each box only
  after its stated verification passes.
- Run `pnpm openspec validate --all --strict` before finishing.
- Write OpenSpec artifacts, code comments and commit messages in English.

## Code rules

- `src/core/` and `src/providers/` must not import React.
- Any new network origin must be added to `csp.config.ts` and justified in
  the change's `design.md`.
- Never log, persist or send task content anywhere except Google Tasks or a
  file the user explicitly downloads.
- Every mapping or migration function gets unit tests.

## Do not commit

Personal agent scratch files (plans, chat exports, notes) belong in `.local/`
(git-ignored), not in the repo. Plans that matter go into an OpenSpec change.
