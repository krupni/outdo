import { describe, expect, it } from 'vitest'
import {
  pageUrl,
  parseSiteOrigin,
  robotsTxt,
  seoPlugin,
  seoTags,
  sitemapXml,
} from './vite-plugin-seo.ts'

describe('parseSiteOrigin', () => {
  it.each([
    ['https://outdo.example.com', 'https://outdo.example.com'],
    ['https://outdo.example.com/', 'https://outdo.example.com'],
    [' http://localhost:4173 ', 'http://localhost:4173'],
  ])('accepts %j', (value, origin) => {
    expect(parseSiteOrigin(value)).toBe(origin)
  })

  it.each([
    undefined,
    '',
    'outdo.example.com',
    'ftp://example.com',
    'https://example.com/outdo/',
    'https://example.com/?a=1',
    'https://user@example.com',
  ])('rejects %j', (value) => {
    expect(parseSiteOrigin(value)).toBeUndefined()
  })
})

describe('pageUrl', () => {
  it('maps the start page to the base path', () => {
    expect(pageUrl('https://a.test', '/', 'index.html')).toBe('https://a.test/')
    expect(pageUrl('https://a.test', '/outdo/', 'index.html')).toBe('https://a.test/outdo/')
  })

  it('appends other files to the base path', () => {
    expect(pageUrl('https://a.test', '/', 'terms.html')).toBe('https://a.test/terms.html')
    expect(pageUrl('https://a.test', '/outdo', 'og-image.png')).toBe(
      'https://a.test/outdo/og-image.png',
    )
  })
})

describe('seoTags', () => {
  it('adds canonical, og:url and absolute image URLs for the page', () => {
    const tags = seoTags('https://a.test', '/outdo/', 'privacy.html')
    const attr = (name: string) =>
      tags.find((t) => t.attrs?.property === name || t.attrs?.name === name)?.attrs?.content

    expect(tags[0]).toMatchObject({
      tag: 'link',
      attrs: { rel: 'canonical', href: 'https://a.test/outdo/privacy.html' },
    })
    expect(attr('og:url')).toBe('https://a.test/outdo/privacy.html')
    expect(attr('og:image')).toBe('https://a.test/outdo/og-image.png')
    expect(attr('twitter:image')).toBe('https://a.test/outdo/og-image.png')
    expect(attr('og:image:width')).toBe('1200')
    expect(attr('og:image:height')).toBe('630')
    expect(attr('og:image:alt')).toMatch(/Microsoft To Do/)
  })
})

describe('robotsTxt', () => {
  it('allows the whole site and points at the sitemap', () => {
    expect(robotsTxt('https://a.test', '/')).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://a.test/sitemap.xml\n',
    )
    expect(robotsTxt('https://a.test', '/outdo/')).toContain(
      'Sitemap: https://a.test/outdo/sitemap.xml',
    )
  })
})

describe('sitemapXml', () => {
  it('lists the three public pages', () => {
    const xml = sitemapXml('https://a.test', '/')
    expect(xml).toContain('<loc>https://a.test/</loc>')
    expect(xml).toContain('<loc>https://a.test/privacy.html</loc>')
    expect(xml).toContain('<loc>https://a.test/terms.html</loc>')
    expect(xml).not.toContain('redirect')
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
  })
})

describe('seoPlugin', () => {
  // Calls the plugin's hooks the way Vite does, without a real build.
  function build(env: Record<string, string>, base: string) {
    const plugin = seoPlugin()
    const call = (hook: unknown, self: unknown, ...args: unknown[]) => {
      const fn = (typeof hook === 'function' ? hook : (hook as { handler: unknown }).handler) as (
        ...a: unknown[]
      ) => unknown
      return fn.apply(self, args)
    }
    call(plugin.configResolved, undefined, { env, base })
    const emitted: string[] = []
    call(plugin.generateBundle, { emitFile: (f: { fileName: string }) => emitted.push(f.fileName) })
    const tags = (file: string) =>
      call(plugin.transformIndexHtml, undefined, '', {
        filename: `/repo/${file}`,
        path: `/${file}`,
      })
    return { emitted, tags }
  }

  it('adds tags, robots.txt and sitemap.xml with a site URL at the root', () => {
    const { emitted, tags } = build({ VITE_SITE_URL: 'https://a.test' }, '/')
    expect(emitted).toEqual(['robots.txt', 'sitemap.xml'])
    expect(tags('index.html')).toEqual(seoTags('https://a.test', '/', 'index.html'))
    expect(tags('terms.html')).toEqual(seoTags('https://a.test', '/', 'terms.html'))
  })

  it('adds nothing to the sign-in redirect page', () => {
    expect(build({ VITE_SITE_URL: 'https://a.test' }, '/').tags('redirect.html')).toBeUndefined()
  })

  it('skips robots.txt under a sub-path', () => {
    const { emitted, tags } = build({ VITE_SITE_URL: 'https://a.test' }, '/outdo/')
    expect(emitted).toEqual(['sitemap.xml'])
    expect(tags('index.html')).toEqual(seoTags('https://a.test', '/outdo/', 'index.html'))
  })

  it.each([
    ['no site URL', {}, '/'],
    ['an invalid site URL', { VITE_SITE_URL: 'outdo.test' }, '/'],
    ['a relative base', { VITE_SITE_URL: 'https://a.test' }, './'],
  ])('adds nothing with %s', (_label, env, base) => {
    const { emitted, tags } = build(env, base)
    expect(emitted).toEqual([])
    expect(tags('index.html')).toBeUndefined()
  })
})
