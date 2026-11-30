import { afterEach, describe, expect, it } from 'vitest'
import { BEACON_SRC, startAnalytics } from './analytics'

const TOKEN = '0123456789abcdef0123456789abcdef'
const beacons = () => document.querySelectorAll(`script[src="${BEACON_SRC}"]`)

afterEach(() => {
  for (const s of beacons()) s.remove()
})

describe('startAnalytics (task 2.1)', () => {
  it('does nothing without a token (forks, self-hosting)', () => {
    expect(startAnalytics({ token: undefined, production: true })).toBe(false)
    expect(beacons()).toHaveLength(0)
  })

  it('does nothing in development or tests, even with a token (spec: development and tests)', () => {
    expect(startAnalytics({ token: TOKEN, production: false })).toBe(false)
    expect(startAnalytics({ token: TOKEN })).toBe(false) // vitest is not a production build
    expect(beacons()).toHaveLength(0)
  })

  it('rejects a malformed token', () => {
    expect(startAnalytics({ token: '"><script>', production: true })).toBe(false)
    expect(beacons()).toHaveLength(0)
  })

  it('adds one deferred Cloudflare beacon with the token in production (spec: build with a token)', () => {
    expect(startAnalytics({ token: TOKEN, production: true })).toBe(true)
    expect(startAnalytics({ token: TOKEN, production: true })).toBe(false)
    const [script] = beacons()
    expect(beacons()).toHaveLength(1)
    expect(script).toHaveProperty('defer', true)
    expect(JSON.parse((script as HTMLScriptElement).dataset.cfBeacon ?? '')).toEqual({
      token: TOKEN,
    })
  })
})
