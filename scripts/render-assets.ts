/**
 * Renders the social preview image and the Apple touch icon from the HTML
 * sources in scripts/assets/ into public/. Run with `pnpm assets` after
 * editing a source; the PNGs are committed, so builds need no browser.
 */
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const ASSETS = [
  { source: 'og-image.html', output: 'og-image.png', width: 1200, height: 630 },
  { source: 'apple-touch-icon.html', output: 'apple-touch-icon.png', width: 180, height: 180 },
] as const

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
try {
  for (const asset of ASSETS) {
    const page = await browser.newPage({
      viewport: { width: asset.width, height: asset.height },
      deviceScaleFactor: 1,
    })
    await page.goto(new URL(`./assets/${asset.source}`, import.meta.url).href)
    await page.evaluate(() => document.fonts.ready)
    const path = fileURLToPath(new URL(`../public/${asset.output}`, import.meta.url))
    await page.screenshot({ path, type: 'png' })
    await page.close()
    console.log(`Rendered public/${asset.output} (${asset.width}×${asset.height})`)
  }
} finally {
  await browser.close()
}
