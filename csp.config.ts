/**
 * Content Security Policy for the production build — the network allowlist.
 *
 * Every origin added here must be justified in the design.md of an accepted
 * OpenSpec change (see openspec/config.yaml). Keep entries as exact origins,
 * never wildcards.
 */

type FetchDirective =
  | 'connect-src'
  | 'script-src'
  | 'style-src'
  | 'img-src'
  | 'font-src'
  | 'frame-src'

/** Extra origins allowed on top of 'self', per directive. */
export const allowedOrigins: Record<FetchDirective, readonly string[]> = {
  'connect-src': [
    // Microsoft sign-in: metadata and token endpoint (MSAL), add-todo-to-google-tasks-migration.
    'https://login.microsoftonline.com',
    // Microsoft Graph To Do API (read-only).
    'https://graph.microsoft.com',
    // Google Identity Services: token popup and revoke (add-todo-to-google-tasks-migration).
    'https://accounts.google.com',
    // Google token revocation on Disconnect: GIS revoke() POSTs here.
    'https://oauth2.googleapis.com',
    // Google account email and id, read once after sign-in (OpenID userinfo).
    'https://openidconnect.googleapis.com',
    // Google Tasks API: create lists and tasks.
    'https://tasks.googleapis.com',
  ],
  // Google Identity Services script, loaded only when the user opens the Google step.
  'script-src': ['https://accounts.google.com'],
  'style-src': [],
  'img-src': [],
  'font-src': [],
  // MSAL silent token renewal falls back to a hidden iframe on the sign-in origin.
  // Google Identity Services uses frames on its own origin.
  'frame-src': ['https://login.microsoftonline.com', 'https://accounts.google.com'],
}

/**
 * Non-origin sources that a directive needs, with the reason. Only for things
 * the browser or a vetted library requires — never for remote content.
 */
const extraSources: Partial<Record<FetchDirective, readonly string[]>> = {
  // Radix UI (via react-remove-scroll) injects a <style> element while menus
  // and dialogs are open. Inline styles cannot run code or send data;
  // scripts stay strictly 'self'.
  'style-src': ["'unsafe-inline'"],
}

/** Cloudflare Web Analytics site tokens are 32 hex characters (ADR 0014). */
export function isAnalyticsToken(token: unknown): token is string {
  return typeof token === 'string' && /^[0-9a-f]{32}$/i.test(token)
}

/**
 * Cloudflare Web Analytics (ADR 0014, add-visit-analytics): only in builds
 * made with VITE_CF_ANALYTICS_TOKEN. Beacon script, and the page-view report.
 */
export const analyticsOrigins: Partial<Record<FetchDirective, readonly string[]>> = {
  'script-src': ['https://static.cloudflareinsights.com'],
  'connect-src': ['https://cloudflareinsights.com'],
}

export function buildCsp(
  origins: Record<FetchDirective, readonly string[]> = allowedOrigins,
  { analytics = false }: { analytics?: boolean } = {},
) {
  const fetchDirectives = (Object.keys(origins) as FetchDirective[]).map((name) =>
    [
      name,
      "'self'",
      ...(extraSources[name] ?? []),
      ...origins[name],
      ...(analytics ? (analyticsOrigins[name] ?? []) : []),
    ].join(' '),
  )
  return [
    "default-src 'self'",
    ...fetchDirectives,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}
