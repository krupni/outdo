# Proposal

## Why

OutDo is about to go public (GitHub, Product Hunt, social posts). Today a
shared link shows no preview image or card, and search engines get only a
title and a description on the start page. Pages need proper titles,
descriptions and social-preview tags, plus `robots.txt` and a sitemap, so
the site can be found and looks right when shared.

## What Changes

- Every public page (start, privacy, terms) gets its own title and
  description, Open Graph tags (`og:title`, `og:description`, `og:type`,
  `og:site_name`) and a Twitter/X `summary_large_image` card, plus
  `theme-color` and an Apple touch icon.
- A 1200×630 social preview image (`og-image.png`) and a 180×180
  `apple-touch-icon.png`, rendered from HTML sources kept in the repo by a
  script (`pnpm assets`), so forks can restyle and regenerate them.
- With a build-time `VITE_SITE_URL` (the site's public origin), the build
  adds absolute URLs (canonical link, `og:url`, `og:image` with size and
  alt text), `sitemap.xml` and, when served from the origin root,
  `robots.txt` with a `Sitemap:` line. Without it, those are left out
  (relative previews are not valid), so forks never point at another site.
- The sign-in redirect page is marked `noindex`.

Out of scope:

- Structured data (JSON-LD): it would need an inline script exception in
  the CSP and brings no rich result for an app without ratings.
- Per-language pages, server-side rendering, a web app manifest/PWA.

Privacy impact:

- **Data read / storage:** none new.
- **Network:** none. The tags are read by crawlers and link previewers;
  the page itself loads only its own files (the touch icon and preview
  image are same-origin and not requested by browsers on load).

## Capabilities

### New Capabilities

- `page-metadata`: titles, descriptions, social-preview tags and images,
  `robots.txt` and the sitemap.

### Modified Capabilities

None.

## Impact

- `index.html`, `privacy.html`, `terms.html`, `redirect.html`.
- New `scripts/vite-plugin-seo.ts` (+ tests), `scripts/render-assets.ts`,
  `scripts/assets/*.html`, `public/og-image.png`,
  `public/apple-touch-icon.png`.
- `vite.config.ts`, `package.json` (script),
  `.github/workflows/deploy.yml`, `docs/self-hosting.md`, `src/vite-env.d.ts`.
