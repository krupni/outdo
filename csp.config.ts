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

export function buildCsp(origins: Record<FetchDirective, readonly string[]> = allowedOrigins) {
  const fetchDirectives = (Object.keys(origins) as FetchDirective[]).map((name) =>
    [name, "'self'", ...(extraSources[name] ?? []), ...origins[name]].join(' '),
  )
  return [
    "default-src 'self'",
    ...fetchDirectives,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}
