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

  it('opens on the start page without a step indicator', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: strings.start.headline })).toBeVisible()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.getByText(strings.microsoft.notConfigured)).toBeInTheDocument()
  })
})
