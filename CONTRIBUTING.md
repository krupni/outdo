# Contributing to Relist

Thanks for helping! Relist uses **spec-driven development** with
[OpenSpec](https://openspec.dev/): we agree on _what_ to build in a short
written proposal before writing code.

## Local setup

Development runs locally (no Docker). You need Node 24 LTS — install it with
any version manager (`fnm`, `mise`, `nvm`; the repo has `.nvmrc`) — and
pnpm 12, then:

```bash
npm install --global pnpm@12
pnpm install
pnpm dev
```

All commands are listed in the [README](README.md#development).

## Local checks (git hooks)

`pnpm install` installs git hooks with [lefthook](https://lefthook.dev/):

| Hook         | What runs                                                                                             | Time  |
| ------------ | ----------------------------------------------------------------------------------------------------- | ----- |
| `pre-commit` | Biome fixes and formats the staged files                                                              | < 1 s |
| `commit-msg` | [commitlint](https://commitlint.js.org/): Conventional Commits (`feat:`, `fix:`, `docs:`, `spec:`, …) | < 1 s |
| `pre-push`   | lint, typecheck, tests with coverage thresholds, OpenSpec validation, build, CSP smoke test           | ~10 s |

The smoke test needs Chrome; without it the hook prints a warning and
continues. Skip hooks only in an emergency: `LEFTHOOK=0 git push`.

Coverage thresholds (`pnpm test:coverage`): 90 % for `src/core`, 85 % for
`src/providers`, 70 % elsewhere.

## Working with AI agents

The repo ships a shared Claude Code setup in `.claude/` (other agents read
`AGENTS.md` and `.agents/skills/`):

- `settings.json` — safe commands are pre-approved, `git push` and adding
  dependencies ask first, reading `.env*` is denied. Put personal overrides
  in `.claude/settings.local.json` (git-ignored).
- A hook formats every file the agent edits with Biome.
- Subagents `architecture-reviewer` and `privacy-reviewer` review a diff
  against `docs/architecture.md` and the privacy guarantees. Ask for them
  before committing changes to `src/`, `csp.config.ts` or dependencies.
- Skills: OpenSpec workflows (propose, apply, verify, archive, …) and the
  official shadcn/ui skill (`skills-lock.json` pins its version; update with
  `pnpm dlx skills update`).

## How a change flows

1. **Open an issue** describing the problem or idea (optional for small fixes).
2. **Propose** — create `openspec/changes/<change-name>/` with:
   - `proposal.md` — why, what changes, what is out of scope, privacy impact
   - `specs/<capability>/spec.md` — requirement deltas with scenarios
   - `design.md` — how (only for non-trivial changes)
   - `tasks.md` — checklist of implementation steps

   You can write these by hand, with `pnpm openspec new change <name>`, or ask
   your AI agent to use the `openspec-propose` skill.
3. **Review** — open a PR with just the proposal. Discussion happens there.
4. **Apply** — implement the tasks (same or follow-up PR), ticking boxes in
   `tasks.md` as you go.
5. **Archive** — after merge, a maintainer runs
   `pnpm openspec archive <change-name>`, which folds the spec deltas into
   `openspec/specs/` and moves the change to `openspec/changes/archive/`.

Bug fixes that restore behavior already described in `openspec/specs/` do not
need a proposal — just a PR with a test.

## What belongs in the repository

| Commit                                                                                           | Do not commit                                                         |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `openspec/` — specs, active changes, archive (this _is_ the design history)                      | Personal AI chat logs, scratch plans, prompts → put them in `.local/` |
| `AGENTS.md`, `CLAUDE.md` — shared agent instructions                                             | `.claude/settings.local.json`, other per-user tool settings           |
| `.agents/skills/`, `.claude/skills/` — OpenSpec agent skills (regenerate with `openspec update`) | `.env.local` with your own OAuth client IDs                           |

AI-generated `proposal.md` / `tasks.md` are welcome **if a human has read and
stands behind them** — they are reviewed like code.

## Ground rules

- Read `openspec/config.yaml`: no backend, no telemetry, CSP allowlist,
  read-only Microsoft access.
- Follow [docs/architecture.md](docs/architecture.md): ports and adapters,
  imports point inwards only (Biome enforces it). A change to an
  architectural decision needs a new [ADR](docs/adr/).
- The `pre-push` hook runs every check; run `pnpm exec lefthook run pre-push` to try it without pushing.
- Commit messages in English; [Conventional Commits](https://www.conventionalcommits.org/) style preferred
  (`feat:`, `fix:`, `docs:`, `spec:` for OpenSpec-only changes).
