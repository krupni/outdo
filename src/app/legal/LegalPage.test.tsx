import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SOURCE_URL } from '../config'
import { PRIVACY, TERMS } from './content'
import { LegalPage } from './LegalPage'

describe('legal pages (task 1.1)', () => {
  it('shows the privacy policy with its date and the Limited Use statement (spec: open the policy)', () => {
    render(<LegalPage document={PRIVACY} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument()
    expect(screen.getByText(PRIVACY.updated)).toBeInTheDocument()
    expect(screen.getByText(/Limited Use requirements/)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Google API Services User Data Policy' }),
    ).toHaveAttribute('href', 'https://developers.google.com/terms/api-services-user-data-policy')
    expect(screen.getAllByText(/sets no cookies/).length).toBeGreaterThan(0)
    expect(screen.getByText(/Cloudflare Web Analytics/)).toHaveTextContent(/sends it no tasks/)
    expect(screen.getByRole('link', { name: 'Cloudflare Privacy Policy' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'GitHub issues' })).toHaveAttribute(
      'href',
      `${SOURCE_URL.replace(/\/$/, '')}/issues`,
    )
  })

  it('shows the terms: free, MIT, as is, not affiliated (spec: open the terms)', () => {
    render(<LegalPage document={TERMS} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeInTheDocument()
    expect(screen.getByText(TERMS.updated)).toBeInTheDocument()
    expect(screen.getByText(/MIT license/)).toBeInTheDocument()
    expect(screen.getByText(/"as is"/)).toBeInTheDocument()
    expect(screen.getByText(/not affiliated with/)).toBeInTheDocument()
  })

  it('opens outside links in a new tab without a referrer', () => {
    render(<LegalPage document={PRIVACY} />)
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
    }
  })
})
