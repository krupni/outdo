import { describe, expect, it } from 'vitest'
import type { AuthProvider } from '@/core/ports'
import { authOnly, redirectBridgeUrl } from './composition'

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
})
