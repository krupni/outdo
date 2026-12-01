# Tasks

## 1. Tags

- [x] 1.1 Titles, descriptions, Open Graph/Twitter static tags, `theme-color` and touch icon link in `index.html`, `privacy.html`, `terms.html`; `noindex` in `redirect.html`; verify by reading the built HTML
- [x] 1.2 `scripts/vite-plugin-seo.ts` (canonical, `og:url`, absolute image URLs and `sitemap.xml` only with a valid `VITE_SITE_URL`; `robots.txt` only at base `/`) wired into `vite.config.ts`; verify unit tests for origin validation, URL building with and without a base path, robots and sitemap text, and the plugin hooks (no origin, redirect page, non-root or relative base)

## 2. Images

- [x] 2.1 `scripts/assets/*.html`, `scripts/render-assets.ts` and `pnpm assets`; commit `public/og-image.png` (1200×630) and `public/apple-touch-icon.png` (180×180); verify sizes and look

## 3. Wiring and docs

- [x] 3.1 `VITE_SITE_URL` in `src/vite-env.d.ts`, the Pages workflow and `docs/self-hosting.md`

## 4. Integration check

- [x] 4.1 Build with and without `VITE_SITE_URL`: tags, `robots.txt` and `sitemap.xml` present only with it; smoke test passes; lint, typecheck, tests, `pnpm openspec validate --all --strict`
