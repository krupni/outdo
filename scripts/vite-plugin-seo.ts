import { basename } from 'node:path'
import type { HtmlTagDescriptor, Plugin } from 'vite'

/** Public pages, in sitemap order. */
export const PUBLIC_PAGES = ['index.html', 'privacy.html', 'terms.html'] as const

export const OG_IMAGE = {
  file: 'og-image.png',
  width: 1200,
  height: 630,
  alt: 'OutDo: move Microsoft To Do to Google Tasks, or export it to CSV, JSON, Markdown, iCalendar and Todoist',
} as const

/**
 * The site's public origin (`https://example.com`) from VITE_SITE_URL, or
 * undefined when it is missing or not a bare http(s) origin.
 */
export function parseSiteOrigin(value: string | undefined): string | undefined {
  if (!value) return undefined
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    return undefined
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined
  if (url.pathname !== '/' || url.search || url.hash || url.username) return undefined
  return url.origin
}

/** Absolute URL of a file under the base path; the start page maps to the base itself. */
export function pageUrl(origin: string, base: string, file: string): string {
  const root = base.endsWith('/') ? base : `${base}/`
  return `${origin}${root}${file === 'index.html' ? '' : file}`
}

/** Head tags that need absolute URLs, for one public page. */
export function seoTags(origin: string, base: string, file: string): HtmlTagDescriptor[] {
  const url = pageUrl(origin, base, file)
  const image = pageUrl(origin, base, OG_IMAGE.file)
  const meta = (key: 'property' | 'name', name: string, content: string): HtmlTagDescriptor => ({
    tag: 'meta',
    attrs: { [key]: name, content },
    injectTo: 'head',
  })
  return [
    { tag: 'link', attrs: { rel: 'canonical', href: url }, injectTo: 'head' },
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('property', 'og:image:type', 'image/png'),
    meta('property', 'og:image:width', String(OG_IMAGE.width)),
    meta('property', 'og:image:height', String(OG_IMAGE.height)),
    meta('property', 'og:image:alt', OG_IMAGE.alt),
    meta('name', 'twitter:image', image),
    meta('name', 'twitter:image:alt', OG_IMAGE.alt),
  ]
}

/**
 * Allows everything and points at the sitemap. The sign-in redirect page is
 * kept out of search by its own `noindex`, which crawlers must be allowed to
 * read, so it is not disallowed here.
 */
export function robotsTxt(origin: string, base: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${pageUrl(origin, base, 'sitemap.xml')}`,
    '',
  ].join('\n')
}

export function sitemapXml(origin: string, base: string): string {
  const urls = PUBLIC_PAGES.map((file) => `  <url><loc>${pageUrl(origin, base, file)}</loc></url>`)
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

/**
 * Adds canonical/Open Graph URLs, robots.txt and sitemap.xml when the build
 * knows the site's public origin (VITE_SITE_URL). Without it nothing is
 * added, so self-hosted builds never point at another site.
 */
export function seoPlugin(): Plugin {
  let origin: string | undefined
  let base = '/'
  return {
    name: 'outdo:seo',
    apply: 'build',
    configResolved(config) {
      base = config.base
      // A relative base (e.g. `./`) gives no absolute URLs: add nothing.
      origin = base.startsWith('/') ? parseSiteOrigin(config.env.VITE_SITE_URL) : undefined
    },
    transformIndexHtml(_html, ctx) {
      const file = basename(ctx.filename)
      if (!origin || !(PUBLIC_PAGES as readonly string[]).includes(file)) return
      return seoTags(origin, base, file)
    },
    generateBundle() {
      if (!origin) return
      // Crawlers read robots.txt only at the origin root.
      if (base === '/') {
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(origin, base) })
      }
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(origin, base) })
    },
  }
}
