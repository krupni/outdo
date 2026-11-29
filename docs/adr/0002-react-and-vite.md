# 0002. React + Vite (not Vue, not Next.js)

- Status: Accepted
- Date: 2026-11-29

## Context

We want a modern look with shadcn/ui and Tailwind, and a large potential
contributor pool. There is nothing to render on a server.

## Decision

React 19 with the React Compiler, built by Vite 8 into a plain static
`dist/`.

## Consequences

- shadcn/ui is native to React; the Vue port trails it.
- Microsoft ships `@azure/msal-react`.
- No server-side features, which we could not use anyway.
