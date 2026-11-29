import { fileURLToPath, URL } from 'node:url'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { cspPlugin } from './scripts/vite-plugin-csp.ts'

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
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
