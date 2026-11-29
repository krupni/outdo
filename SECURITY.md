# Security Policy

Relist handles OAuth access to people's Microsoft and Google accounts, so we
take security reports seriously.

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private reporting:
**Security → Report a vulnerability** on this repository. We aim to reply
within 7 days.

Useful to include: affected version or commit, steps to reproduce, and impact.

## Security model

- **No backend.** Relist is a static site; your browser talks directly to
  Microsoft and Google. There is no server of ours that could leak data.
- **Content Security Policy.** The production build ships a CSP that only
  allows the app's own origin plus the Microsoft/Google endpoints listed in
  [`csp.config.ts`](csp.config.ts). Scripts are limited to `'self'`; inline
  scripts and `eval` are blocked.
- **Tokens** are kept in memory or `sessionStorage` only, never persisted
  beyond the browser session.
- **Exports** are built in the browser and handed straight to the browser's
  download through a temporary object URL. They contain task content only —
  no account ids, tokens or e-mail addresses — and are never uploaded. The
  libraries that build them (`papaparse`, `ical.js`, `fflate`) are loaded
  only when an export starts.

### Known limitations

- On GitHub Pages the CSP is delivered as a `<meta>` tag because Pages cannot
  set response headers. Meta-tag CSP cannot set `frame-ancestors` (clickjacking
  protection) or reporting. If you self-host, send the same policy as an HTTP
  header and add `frame-ancestors 'none'`.
- `style-src` allows `'unsafe-inline'` because the UI library injects
  `<style>` elements at runtime. Inline CSS cannot execute code.

## Supply chain

- pnpm refuses package versions published less than 24 hours ago
  (`minimumReleaseAge`), fails if a package's publishing trust level drops
  (`trustPolicy: no-downgrade`), and only allowlisted packages may run install
  scripts (`allowBuilds`). See [`pnpm-workspace.yaml`](pnpm-workspace.yaml).
- CI installs from the lockfile only (`--frozen-lockfile`).
- Dependabot proposes updates as reviewable pull requests, after a cool-down.
- New runtime dependencies must be justified in an OpenSpec change.
