import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { strings } from './strings'
import { WaitBanner } from './WaitBanner'
import { WaitNotices } from './waits'

afterEach(() => vi.useRealTimers())

describe('WaitNotices and WaitBanner (task 6.8)', () => {
  it('shows a throttling wait and hides it when the wait is over (spec: throttled by the server)', () => {
    vi.useFakeTimers()
    const waits = new WaitNotices()
    render(<WaitBanner waits={waits} />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => waits.report({ provider: 'microsoft', reason: 'throttled', delayMs: 3000 }))
    expect(screen.getByRole('status')).toHaveTextContent(strings.waits.throttled('Microsoft', 3))

    act(() => vi.advanceTimersByTime(3000))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('names Google and transient errors, and the latest wait wins', () => {
    vi.useFakeTimers()
    const waits = new WaitNotices()
    render(<WaitBanner waits={waits} />)
    act(() => waits.report({ provider: 'microsoft', reason: 'throttled', delayMs: 1000 }))
    act(() => waits.report({ provider: 'google', reason: 'transient', delayMs: 2400 }))
    expect(screen.getByRole('status')).toHaveTextContent(strings.waits.transient('Google', 2))
    act(() => vi.advanceTimersByTime(1500))
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})
