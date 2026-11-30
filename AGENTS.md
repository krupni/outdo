# Agent instructions

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot, …)
working in this repository. Humans: see [CONTRIBUTING.md](CONTRIBUTING.md).

## What this project is

OutDo migrates Microsoft To Do data to Google Tasks **entirely in the
browser**. Read `openspec/config.yaml` before planning anything — its
constraints (no backend, no telemetry beyond opt-in cookieless page views,
CSP allowlist, read-only Microsoft access, tokens only for the session) are
non-negotiable.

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
- Before archiving a change, use the `openspec-verify-change` skill.
- Write OpenSpec artifacts, code comments and commit messages in English.

## Architecture

Read [docs/architecture.md](docs/architecture.md) before writing code. Ports
and adapters, dependencies point inwards only:

- `src/core/domain` — pure models and mapping; imports nothing else.
- `src/core/engine` + `src/core/ports.ts` — plan/run state machine; depends
  on the domain and talks to the outside only through ports.
- `src/providers/*` — adapters (Graph, Google Tasks, storage, auth). Parse
  API responses with Valibot in `dto.ts`, return domain models, throw
  `ProviderError` with a `kind`.
- `src/app` — React UI. Only `src/app/composition.ts` may import adapters.

Biome enforces these imports. Significant new decisions get an ADR in
[docs/adr/](docs/adr/) — never edit an accepted ADR, supersede it.

## Reviews

Before committing changes to `src/`, `csp.config.ts`, `index.html` or
dependencies, run the read-only subagents `architecture-reviewer` and
`privacy-reviewer` on the diff and fix `blocking` findings. Commits must
follow Conventional Commits (`commitlint` enforces it); `pnpm exec lefthook
run pre-push` runs every check locally.

## Code rules

- `src/core/` and `src/providers/` must not import React.
- Any new network origin must be added to `csp.config.ts` and justified in
  the change's `design.md`.
- Never log, persist or send task content anywhere except Google Tasks or a
  file the user explicitly downloads.
- Every mapping or migration function gets unit tests.
- Dependencies (ADR 0012): for general problems (parsing, dates, time
  zones, crypto, protocols) use a well-maintained, widely used package
  instead of writing your own; write only project logic yourself. Name and
  justify every new dependency in the OpenSpec change's design.md.

## Do not commit

Personal agent scratch files (plans, chat exports, notes) belong in `.local/`
(git-ignored), not in the repo. Plans that matter go into an OpenSpec change.
