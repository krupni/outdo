# Security Policy

OutDo handles OAuth access to people's Microsoft and Google accounts, so we
take security reports seriously.

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's private reporting:
**Security → Report a vulnerability** on
[this repository](https://github.com/krupni/outdo/security), or email
[contact@krupni.com](mailto:contact@krupni.com). We aim to reply within
7 days.

Useful to include: affected version or commit, steps to reproduce, and impact.

## Security model

- **No backend.** OutDo is a static site; your browser talks directly to
  Microsoft and Google. There is no server of ours that could leak data.
- **Content Security Policy.** The production build ships a CSP that only
  allows the app's own origin plus the Microsoft/Google endpoints listed in
  [`csp.config.ts`](csp.config.ts). Scripts are limited to `'self'` plus
  Google Identity Services (`https://accounts.google.com`), which is loaded
  only when you open the Google step, and, in builds made with
  `VITE_CF_ANALYTICS_TOKEN`, Cloudflare's Web Analytics beacon
  (`https://static.cloudflareinsights.com`); inline scripts and `eval` are
  blocked.
- **Tokens** are kept in memory or `sessionStorage` only, never persisted
  beyond the browser session.
- **Exports** are built in the browser and handed straight to the browser's
  download through a temporary object URL. They contain task content only —
  no account ids, tokens or e-mail addresses — and are never uploaded. The
  libraries that build them (`papaparse`, `ical.js`, `fflate`) are loaded
  only when an export starts.

### Known limitations

- **Visit statistics on the hosted site.** Builds made with
  `VITE_CF_ANALYTICS_TOKEN` load Cloudflare's Web Analytics beacon from
  `static.cloudflareinsights.com` (allowed in the CSP only in those builds).
  It counts page views without cookies, and OutDo sends it no task or
  account data. It cannot be pinned with Subresource Integrity. Like any
  script in the page, it could read what the page shows (task titles) and
  the Microsoft token cache in `sessionStorage`, and talk to the origins the
  CSP allows. OutDo trusts Cloudflare here as the operator's analytics
  provider.

- **Google's sign-in script runs in the page.** Google Identity Services is
  loaded from `accounts.google.com` when you open the Google step, and it
  cannot be pinned with Subresource Integrity because Google updates it in
  place. Like any script in the page, it could read what the page shows
  (task titles) and the Microsoft token cache in `sessionStorage`, and talk
  to the origins the CSP allows. OutDo trusts Google here as the identity
  provider you are signing in to; besides the optional Cloudflare beacon,
  it is the only third-party script.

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
