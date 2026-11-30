import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AuthFailureReason } from '@/core/domain'
import { FakeMicrosoftAuth } from '../testing/fakeAuth'
import { useMicrosoftSignIn } from './useMicrosoftSignIn'

describe('useMicrosoftSignIn (task 2.2)', () => {
  it('signs in and reports the account (spec: successful sign-in)', async () => {
    const onAccountChange = vi.fn()
    const { result } = renderHook(() =>
      useMicrosoftSignIn(new FakeMicrosoftAuth(), onAccountChange),
    )
    await act(() => result.current.connect())
    expect(onAccountChange).toHaveBeenCalledWith({ id: 'a1', label: 'anna@example.com' })
    expect(result.current.error).toBeUndefined()
    expect(result.current.busy).toBe(false)
  })

  it('signs out (spec: disconnect)', async () => {
    const auth = new FakeMicrosoftAuth({ id: 'a1', label: 'anna@example.com' })
    const onAccountChange = vi.fn()
    const { result } = renderHook(() => useMicrosoftSignIn(auth, onAccountChange))
    await act(() => result.current.disconnect())
    expect(auth.account).toBeUndefined()
    expect(onAccountChange).toHaveBeenCalledWith(undefined)
  })

  it.each<[AuthFailureReason | 'network', string]>([
    ['cancelled', 'cancelled'],
    ['adminConsentRequired', 'adminConsentRequired'],
    ['popupBlocked', 'popupBlocked'],
    ['network', 'network'],
  ])('maps a %s failure to a message key and can try again', async (reason, key) => {
    const auth = new FakeMicrosoftAuth()
    auth.failWith = reason
    const onAccountChange = vi.fn()
    const { result } = renderHook(() => useMicrosoftSignIn(auth, onAccountChange))
    await act(() => result.current.connect())
    expect(result.current.error).toBe(key)
    expect(result.current.busy).toBe(false)
    expect(onAccountChange).not.toHaveBeenCalled()
  })

  it('forgets the account even if signing out fails', async () => {
    const auth = new FakeMicrosoftAuth({ id: 'a1', label: 'anna@example.com' })
    auth.signOut = async () => {
      throw new Error('storage unavailable')
    }
    const onAccountChange = vi.fn()
    const { result } = renderHook(() => useMicrosoftSignIn(auth, onAccountChange))
    await act(() => expect(result.current.disconnect()).rejects.toThrow())
    expect(onAccountChange).toHaveBeenCalledWith(undefined)
  })
})
