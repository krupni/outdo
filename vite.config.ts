import { fileURLToPath, URL } from 'node:url'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { cspPlugin } from './scripts/vite-plugin-csp.ts'
import { seoPlugin } from './scripts/vite-plugin-seo.ts'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app from /<repo>/; set BASE_PATH in CI.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    // React Compiler (stable Babel build); auto-memoizes components.
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    cspPlugin(),
    // Canonical/Open Graph URLs, robots.txt, sitemap.xml when VITE_SITE_URL is set.
    seoPlugin(),
  ],
  build: {
    rolldownOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        // MSAL 5 redirect bridge for popup sign-in (see src/redirect-bridge.ts).
        redirect: fileURLToPath(new URL('./redirect.html', import.meta.url)),
        // Privacy policy and terms of service (src/legal.tsx).
        privacy: fileURLToPath(new URL('./privacy.html', import.meta.url)),
        terms: fileURLToPath(new URL('./terms.html', import.meta.url)),
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
