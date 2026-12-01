import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'
import { AUTHOR_NAME, AUTHOR_URL, SOURCE_URL } from './config'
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
    expect(screen.queryByRole('navigation', { name: strings.steps.label })).not.toBeInTheDocument()
    expect(screen.getByText(strings.microsoft.notConfigured)).toBeInTheDocument()
  })

  it('links the privacy policy and terms in the footer, and the logo to home (spec: links on every page)', () => {
    render(<App />)
    const footer = screen.getByRole('navigation', { name: strings.footerNav })
    expect(within(footer).getByRole('link', { name: strings.privacyLink })).toHaveAttribute(
      'href',
      '/privacy.html',
    )
    expect(within(footer).getByRole('link', { name: strings.termsLink })).toHaveAttribute(
      'href',
      '/terms.html',
    )
    expect(screen.getByRole('link', { name: strings.appName })).toHaveAttribute('href', '/')
  })

  it("names the author's website in the footer (add-author-and-contact 1.2)", () => {
    render(<App />)
    const contentinfo = screen.getByRole('contentinfo')
    const author = within(contentinfo).getByRole('link', { name: AUTHOR_NAME })
    expect(author).toHaveAttribute('href', AUTHOR_URL)
    expect(author).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
    expect(author.parentElement).toHaveTextContent(`${strings.madeBy} ${AUTHOR_NAME}`)
  })
})
