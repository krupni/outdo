import { afterEach, describe, expect, it, vi } from 'vitest'

// config.ts reads import.meta.env once at import time, so each case
// stubs the env and imports a fresh copy (add-author-and-contact 1.1).
async function load(env: Record<string, string>) {
  vi.resetModules()
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
  return import('./config')
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('contact config', () => {
  it('uses the official contact details by default', async () => {
    const config = await load({ VITE_CONTACT_EMAIL: '', VITE_AUTHOR_URL: '' })
    expect(config.CONTACT_EMAIL).toBe('contact@krupni.com')
    expect(config.AUTHOR_URL).toBe('https://krupni.com')
    expect(config.AUTHOR_NAME).toBe('krupni.com')
  })

  it("takes a self-hosted copy's own details", async () => {
    const config = await load({
      VITE_CONTACT_EMAIL: 'hello@example.com',
      VITE_AUTHOR_URL: 'https://todo.example.com/about',
    })
    expect(config.CONTACT_EMAIL).toBe('hello@example.com')
    expect(config.AUTHOR_URL).toBe('https://todo.example.com/about')
    expect(config.AUTHOR_NAME).toBe('todo.example.com')
  })

  it.each(['javascript:alert(1)', 'example.com', 'ftp://example.com'])(
    'falls back to the official website for %j',
    async (value) => {
      const config = await load({ VITE_AUTHOR_URL: value })
      expect(config.AUTHOR_URL).toBe('https://krupni.com')
      expect(config.AUTHOR_NAME).toBe('krupni.com')
    },
  )
})
