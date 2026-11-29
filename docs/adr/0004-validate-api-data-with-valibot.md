# 0004. Validate external API data with Valibot

- Status: Accepted
- Date: 2026-11-29

## Context

Graph and Google responses are untrusted input. TypeScript types alone do
not check what actually arrives at runtime; a changed field would surface
as `undefined` deep inside the mapping.

## Decision

Each adapter declares Valibot schemas for the responses it uses (`dto.ts`),
parses every response at the boundary and converts it to domain models.
DTO types never leave the adapter.

## Consequences

- Format changes fail early with a clear error naming the field.
- Valibot is modular and tree-shakable (about 1–2 KB for our schemas),
  smaller than Zod for the same job.
- Schemas must be kept in sync with the fields we actually read.
