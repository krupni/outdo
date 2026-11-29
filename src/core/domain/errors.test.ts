import { describe, expect, it } from 'vitest'
import { isProviderError, ProviderError } from './errors'

describe('ProviderError', () => {
  it.each([
    ['auth', false],
    ['throttled', true],
    ['transient', true],
    ['permanent', false],
  ] as const)('%s errors are retryable: %s', (kind, retryable) => {
    const error = new ProviderError(kind, 'failed', { provider: 'google' })
    expect(error.retryable).toBe(retryable)
  })

  it('keeps provider details and the cause', () => {
    const cause = new Error('socket hang up')
    const error = new ProviderError('throttled', 'Too many requests', {
      provider: 'microsoft',
      status: 429,
      retryAfterMs: 2000,
      cause,
    })
    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('ProviderError')
    expect(error).toMatchObject({ provider: 'microsoft', status: 429, retryAfterMs: 2000 })
    expect(error.cause).toBe(cause)
    expect(isProviderError(error)).toBe(true)
    expect(isProviderError(cause)).toBe(false)
  })
})
