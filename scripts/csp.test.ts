import { describe, expect, it } from 'vitest'
import { allowedOrigins, buildCsp } from '../csp.config.ts'

function directive(csp: string, name: string): string | undefined {
  return csp
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `))
}

describe('Content Security Policy', () => {
  it('allows exactly the documented origins (design.md of each change)', () => {
    expect(allowedOrigins).toEqual({
      'connect-src': [
        'https://login.microsoftonline.com',
        'https://graph.microsoft.com',
        'https://accounts.google.com',
        'https://oauth2.googleapis.com',
        'https://openidconnect.googleapis.com',
        'https://tasks.googleapis.com',
      ],
      'script-src': ['https://accounts.google.com'],
      'style-src': [],
      'img-src': [],
      'font-src': [],
      'frame-src': ['https://login.microsoftonline.com', 'https://accounts.google.com'],
    })
    for (const origins of Object.values(allowedOrigins)) {
      for (const origin of origins) expect(origin).toMatch(/^https:\/\/[a-z0-9.-]+$/)
    }
  })

  it('never allows inline or eval scripts; the only foreign script is Google sign-in', () => {
    expect(directive(buildCsp(), 'script-src')).toBe(
      "script-src 'self' https://accounts.google.com",
    )
  })

  it('blocks plugins and base-tag hijacking', () => {
    const csp = buildCsp()
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
  })

  it('adds explicitly allowed origins to their directive only', () => {
    const csp = buildCsp({ ...allowedOrigins, 'connect-src': ['https://api.example.com'] })
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://api.example.com")
    expect(directive(csp, 'script-src')).toBe("script-src 'self' https://accounts.google.com")
  })
})
