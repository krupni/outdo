# Design

## Context

Vite builds four HTML entry points (`index`, `privacy`, `terms`,
`redirect`). The CSP is injected by `scripts/vite-plugin-csp.ts`, which
also forbids inline scripts. The site can be served from any origin and
base path (`BASE_PATH`), and self-hosting must stay possible.

## Decisions

### Static tags in the HTML, URL-dependent tags from a plugin

Title, description, `og:title`, `og:description`, `og:type`,
`og:site_name`, `og:locale`, `twitter:card`, `twitter:title`,
`twitter:description`, `theme-color` and the touch icon are fixed
text, so they live in each HTML file. Everything that needs an absolute
URL comes from a small build-only plugin, `scripts/vite-plugin-seo.ts`:

- input: `VITE_SITE_URL` (an `http(s)` origin, read from the Vite env so it
  works from `.env.local` or CI) and the resolved `base`;
- `transformIndexHtml`: for `index.html`, `privacy.html` and `terms.html`
  adds `<link rel="canonical">`, `og:url`, `og:image`, `og:image:type`,
  `og:image:width`, `og:image:height`, `og:image:alt`, `twitter:image`,
  `twitter:image:alt`; nothing for `redirect.html`, and nothing at all when
  the base path is relative (no absolute URL can be built);
- `generateBundle`: emits `sitemap.xml` with the three public pages and,
  only when the base path is `/` (crawlers read it only at the origin
  root), `robots.txt` (allow all, `Sitemap:` line). `redirect.html` is
  not disallowed, so crawlers can read its `noindex`.

An invalid or missing `VITE_SITE_URL` produces none of these. The Pages
workflow defaults it to `https://<owner>.github.io` only for project pages
(no `PAGES_BASE_PATH`); a custom domain must set it explicitly. The pure
parts (origin check, URL building, robots and sitemap text) are exported
and unit-tested.

Alternative considered: Vite's `%VITE_SITE_URL%` replacement in HTML. It
leaves the placeholder in place when the variable is missing, which would
ship broken absolute URLs in forks.

### Preview image and touch icon from HTML sources

`scripts/assets/og-image.html` (1200×630) and
`scripts/assets/apple-touch-icon.html` (180×180) are rendered to PNG with
`playwright-core`, already a dev dependency for the smoke test, by
`scripts/render-assets.ts` (`pnpm assets`). The PNGs are committed in
`public/` so builds need no browser. No new dependency.

### No JSON-LD

Structured data would need an exception to the inline-script rule in the
CSP plugin; for a free app without ratings it gives no rich result.

## External endpoints and scopes

None. No new network origins; `csp.config.ts` is unchanged.

## Risks

- Some previewers cache cards for days; after changing the image, the
  file name stays the same, so previews may lag. Acceptable.
