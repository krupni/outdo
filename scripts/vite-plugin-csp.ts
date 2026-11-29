import type { Plugin } from 'vite'
import { buildCsp } from '../csp.config.ts'

/**
 * Writes the CSP from csp.config.ts into index.html as a <meta> tag, and fails
 * the build if the output contains inline scripts (which the CSP would block).
 *
 * Build only: the Vite dev server relies on inline scripts for hot reload.
 * GitHub Pages cannot send headers, hence <meta> instead of a header.
 */
export function cspPlugin(): Plugin {
  return {
    name: 'relist:csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const inline = /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.exec(html)
        if (inline) {
          throw new Error(`Inline <script> found in index.html; the CSP forbids it:\n${inline[0]}`)
        }
        return [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCsp() },
            injectTo: 'head-prepend',
          },
        ]
      },
    },
  }
}
