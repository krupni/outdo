import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          // UI: React components and hooks, rendered in a simulated DOM.
          extends: true,
          test: {
            name: 'app',
            environment: 'jsdom',
            include: ['src/app/**/*.test.{ts,tsx}', 'src/components/**/*.test.{ts,tsx}'],
            setupFiles: ['./src/test/setup-dom.ts'],
          },
        },
        {
          // Framework-agnostic logic: runs in plain Node, no DOM.
          extends: true,
          test: {
            name: 'core',
            environment: 'node',
            include: [
              'src/core/**/*.test.ts',
              'src/providers/**/*.test.ts',
              'src/lib/**/*.test.ts',
              'scripts/**/*.test.ts',
            ],
          },
        },
      ],
    },
  }),
)
