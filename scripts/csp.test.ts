import { describe, expect, it } from 'vitest'
import { allowedOrigins, buildCsp } from '../csp.config.ts'

function directive(csp: string, name: string): string | undefined {
  return csp
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `))
}

describe('Content Security Policy', () => {
  it('baseline allowlist contains only the app origin', () => {
    for (const origins of Object.values(allowedOrigins)) expect(origins).toEqual([])
    const csp = buildCsp()
    expect(csp).not.toMatch(/https?:/)
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self'")
  })

  it('never allows inline or eval scripts', () => {
    expect(directive(buildCsp(), 'script-src')).toBe("script-src 'self'")
  })

  it('blocks plugins and base-tag hijacking', () => {
    const csp = buildCsp()
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
  })

  it('adds explicitly allowed origins to their directive only', () => {
    const csp = buildCsp({ ...allowedOrigins, 'connect-src': ['https://api.example.com'] })
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://api.example.com")
    expect(directive(csp, 'script-src')).toBe("script-src 'self'")
  })
})
