/// <reference lib="dom" />
/**
 * Smoke test for the production build (spec: client-only-runtime).
 *
 * Serves dist/ with `vite preview`, opens it in the locally installed Chrome
 * (no browser download), and fails if the first load:
 *   - requests anything outside the app's own origin,
 *   - triggers a Content Security Policy violation or a console error,
 *   - does not show the privacy statement.
 * It also opens the theme menu, because Radix UI injects styles at that point.
 *
 * Usage: pnpm build && pnpm smoke
 *   CHROME_PATH=...    use a specific Chrome/Chromium binary
 *   SMOKE_OPTIONAL=1   warn and pass if no Chrome is installed (git hooks)
 */
import { type Browser, chromium } from 'playwright-core'
import { preview } from 'vite'

const problems: string[] = []

let browser: Browser
try {
  browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
  )
} catch (error) {
  if (!process.env.SMOKE_OPTIONAL) throw error
  console.warn('Smoke test skipped: Chrome not found (set CHROME_PATH to run it).')
  process.exit(0)
}

const server = await preview({ preview: { port: 0, strictPort: false, open: false } })
const baseUrl = server.resolvedUrls?.local[0]
if (!baseUrl) throw new Error('vite preview did not report a URL')
const origin = new URL(baseUrl).origin

try {
  const page = await browser.newPage()

  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.protocol !== 'data:' && url.origin !== origin) {
      problems.push(`Third-party request: ${request.url()}`)
    }
  })
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`Console error: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`Page error: ${error.message}`))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`CSP violation: ${event.violatedDirective} blocked ${event.blockedURI}`)
    })
  })

  await page.goto(baseUrl, { waitUntil: 'networkidle' })

  const csp = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content')
  if (!csp?.includes("script-src 'self'")) problems.push(`Missing or unexpected CSP: ${csp}`)

  const privacy = page.getByText('Your data is processed only in this browser', { exact: false })
  if (!(await privacy.isVisible())) problems.push('Privacy statement is not visible')

  await page.getByRole('button', { name: 'Change theme' }).click()
  await page.getByRole('menuitemradio', { name: 'Dark' }).click()
  await page.waitForLoadState('networkidle')
} finally {
  await browser.close()
  await new Promise<void>((resolve, reject) =>
    server.httpServer.close((error) => (error ? reject(error) : resolve())),
  )
}

if (problems.length > 0) {
  console.error(`Smoke test failed:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
console.log(`Smoke test passed: ${origin} made only same-origin requests, no CSP violations.`)
