/**
 * Optional, cookieless page-view counting with Cloudflare Web Analytics
 * (ADR 0014, spec: client-only-runtime "Optional visit statistics").
 * Loaded only in production builds made with VITE_CF_ANALYTICS_TOKEN; the
 * CSP allows Cloudflare's origins only in those builds. No custom events,
 * nothing about tasks, lists or accounts.
 */

import { isAnalyticsToken } from '../../csp.config'

export const BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js'

interface AnalyticsOptions {
  token?: string | undefined
  production?: boolean
  doc?: Document
}

/** Adds the beacon once; returns whether it did. */
export function startAnalytics({
  token = import.meta.env.VITE_CF_ANALYTICS_TOKEN,
  production = import.meta.env.PROD,
  doc = document,
}: AnalyticsOptions = {}): boolean {
  if (!production || !isAnalyticsToken(token)) return false
  if (doc.querySelector(`script[src="${BEACON_SRC}"]`)) return false
  const script = doc.createElement('script')
  script.defer = true
  script.src = BEACON_SRC
  script.dataset.cfBeacon = JSON.stringify({ token })
  doc.head.append(script)
  return true
}
