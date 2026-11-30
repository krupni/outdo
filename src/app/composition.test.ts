import { describe, expect, it, vi } from 'vitest'
import type { AuthProvider } from '@/core/ports'
import { authOnly, googleServices, redirectBridgeUrl } from './composition'

describe('composition', () => {
  it('builds the redirect bridge URL under the base path', () => {
    expect(redirectBridgeUrl('/', 'http://localhost:5173')).toBe(
      'http://localhost:5173/redirect.html',
    )
    expect(redirectBridgeUrl('/relist/', 'https://user.github.io')).toBe(
      'https://user.github.io/relist/redirect.html',
    )
  })

  it('hands the UI an auth object without token access', async () => {
    const adapter = {
      provider: 'microsoft' as const,
      signIn: async () => ({ id: 'a', label: 'A' }),
      signOut: async () => {},
      currentAccount: () => undefined,
      getAccessToken: async () => 'TOKEN',
    }
    const ui: AuthProvider = authOnly(adapter)
    expect('getAccessToken' in ui).toBe(false)
    await expect(ui.signIn()).resolves.toEqual({ id: 'a', label: 'A' })
  })

  it('wires Google: the UI gets no token access, the writer gets the token (task 6.8)', async () => {
    const calls: { url: string; auth: string | null }[] = []
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      calls.push({ url: String(input), auth: headers.get('authorization') })
      return new Response(JSON.stringify({ items: [] }), {
        headers: { 'content-type': 'application/json' },
      })
    })
    try {
      const adapter = {
        provider: 'google' as const,
        signIn: async () => ({ id: 'g', label: 'G' }),
        signOut: async () => {},
        currentAccount: () => undefined,
        prepare: async () => {},
        getAccessToken: async () => 'G-TOKEN',
      }
      const { google, tasksWriter } = googleServices(adapter)
      expect('getAccessToken' in google).toBe(false)
      expect(google.prepare).toBeTypeOf('function')
      await tasksWriter.listTaskLists()
      expect(calls).toEqual([
        {
          url: 'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=100',
          auth: 'Bearer G-TOKEN',
        },
      ])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
