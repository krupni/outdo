# Design

## Decisions

- **Multi-page build:** `privacy.html` and `terms.html` are Vite inputs
  like `redirect.html`; both load `src/legal.tsx`, which reads
  `data-page` from `<body>` and renders `AppShell` with the matching page.
  It renders without services (no MSAL, no Google), so the pages make no
  outside requests; the CSP plugin adds the same policy to them.
- **Content** lives in `src/app/legal/content.ts` as plain sections
  (heading, paragraphs, optional links), so wording changes are copy
  changes. Dates are fixed strings ("Last updated: 30 November 2026").
- **Contact** is the repository's issue tracker (`SOURCE_URL/issues`); no
  email address is published.
- **Links:** footer gets Privacy · Terms · Source code using
  `import.meta.env.BASE_URL`, so they work under a sub-path and on a
  subdomain.

### External API endpoints and OAuth scopes

None.

## Risks / Trade-offs

- [Not legal advice] → the texts state facts about the app and the
  standard MIT disclaimer; the owner can have them reviewed before scale.
