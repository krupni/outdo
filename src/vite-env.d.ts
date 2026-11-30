/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SOURCE_URL?: string
  /** Microsoft Entra app (client) ID; see docs/self-hosting.md. */
  readonly VITE_MS_CLIENT_ID?: string
  /** Google OAuth client id (Web application); Google Tasks is off without it. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
