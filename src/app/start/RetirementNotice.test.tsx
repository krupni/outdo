import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { strings } from '../strings'
import { daysLeft, RetirementNotice } from './RetirementNotice'

const t = strings.retirement

describe('RetirementNotice (task 1.1)', () => {
  it('counts calendar days to 30 June 2027', () => {
    expect(daysLeft(new Date(2026, 10, 30, 23, 59))).toBe(212)
    expect(daysLeft(new Date(2027, 5, 29, 0, 1))).toBe(1)
    expect(daysLeft(new Date(2027, 5, 30, 12))).toBe(0)
  })

  it('shows the date, days left and the official link before the date (spec: before the date)', () => {
    render(<RetirementNotice now={new Date(2026, 10, 30)} />)
    expect(screen.getByText(t.notice(212))).toBeInTheDocument()
    const link = screen.getByRole('link', { name: t.link })
    expect(link).toHaveAttribute(
      'href',
      'https://support.microsoft.com/en-us/planner/to-do-to-planner',
    )
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  })

  it('says the apps were retired on and after the date (spec: after the date)', () => {
    render(<RetirementNotice now={new Date(2027, 6, 1)} />)
    expect(screen.getByText(t.retired)).toBeInTheDocument()
    expect(screen.queryByText(/days? left/)).not.toBeInTheDocument()
  })
})
