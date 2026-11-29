import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'
import { SOURCE_URL } from './config'
import { strings } from './strings'

describe('App shell', () => {
  it('shows the privacy statement and a link to the source code', () => {
    render(<App />)
    expect(screen.getByText(strings.privacy)).toBeInTheDocument()
    const link = screen.getByRole('link', { name: strings.sourceLink })
    expect(link).toHaveAttribute('href', SOURCE_URL)
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  })

  it('renders the wizard with only the first step active', () => {
    render(<App />)
    const steps = screen.getAllByRole('listitem')
    expect(steps).toHaveLength(6)
    expect(steps[0]).toHaveAttribute('aria-current', 'step')
    for (const step of steps.slice(1)) expect(step).toHaveAttribute('aria-disabled', 'true')
  })
})
