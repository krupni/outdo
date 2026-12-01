import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CONTACT_EMAIL, SOURCE_URL } from '../config'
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

  it.each([
    ['privacy policy', PRIVACY],
    ['terms', TERMS],
  ])('lists the contact email in the %s (add-author-and-contact 1.3)', (_name, doc) => {
    render(<LegalPage document={doc} />)
    const email = screen.getByRole('link', { name: CONTACT_EMAIL })
    expect(email).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`)
    expect(email).not.toHaveAttribute('target')
    expect(screen.getByRole('link', { name: 'GitHub issues' })).toBeInTheDocument()
  })

  it('opens outside links in a new tab without a referrer', () => {
    render(<LegalPage document={PRIVACY} />)
    const outside = screen
      .getAllByRole('link')
      .filter((link) => !link.getAttribute('href')?.startsWith('mailto:'))
    for (const link of outside) {
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
    }
  })
})
