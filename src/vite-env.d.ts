/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SOURCE_URL?: string
  /** Contact address shown on the site; defaults to the official one. */
  readonly VITE_CONTACT_EMAIL?: string
  /** Author's website (absolute http(s) URL) linked in the footer and the contact block. */
  readonly VITE_AUTHOR_URL?: string
  /** Public origin of the site (https://example.com); enables canonical URLs and the sitemap. */
  readonly VITE_SITE_URL?: string
  /** Microsoft Entra app (client) ID; see docs/self-hosting.md. */
  readonly VITE_MS_CLIENT_ID?: string
  /** Google OAuth client id (Web application); Google Tasks is off without it. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** Cloudflare Web Analytics site token; no token, no analytics (ADR 0014). */
  readonly VITE_CF_ANALYTICS_TOKEN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
