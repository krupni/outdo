import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AUTHOR_NAME, AUTHOR_URL, CONTACT_EMAIL, SOURCE_URL } from '../config'
import { DESTINATIONS } from '../destinations'
import { strings } from '../strings'
import { FakeMicrosoftAuth } from '../testing/fakeAuth'
import { StartPage } from './StartPage'

const t = strings.start

function setup(auth: FakeMicrosoftAuth | undefined = new FakeMicrosoftAuth(), google = false) {
  const onAccountChange = vi.fn()
  render(<StartPage auth={auth} googleAvailable={google} onAccountChange={onAccountChange} />)
  return { onAccountChange }
}

describe('StartPage (tasks 4.1, 4.2)', () => {
  it('shows the headline and the connect action (spec: first visit)', () => {
    setup()
    expect(screen.getByRole('heading', { level: 1, name: t.headline })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: strings.microsoft.connect })).toBeEnabled()
    expect(screen.getByText(t.readOnly)).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: strings.steps.label })).not.toBeInTheDocument()
  })

  it('reports the account after signing in', async () => {
    const { onAccountChange } = setup()
    await userEvent.click(screen.getByRole('button', { name: strings.microsoft.connect }))
    expect(onAccountChange).toHaveBeenCalledWith({ id: 'a1', label: 'anna@example.com' })
  })

  it('explains a blocked pop-up next to the button (spec: pop-up blocked)', async () => {
    const auth = new FakeMicrosoftAuth()
    auth.failWith = 'popupBlocked'
    const { onAccountChange } = setup(auth)
    await userEvent.click(screen.getByRole('button', { name: strings.microsoft.connect }))
    expect(await screen.findByText(strings.authErrors.popupBlocked)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: strings.microsoft.connect })).toBeEnabled()
    expect(onAccountChange).not.toHaveBeenCalled()
  })

  it('replaces the action with a notice when sign-in is not configured', () => {
    setup(null as unknown as undefined)
    expect(screen.getByText(strings.microsoft.notConfigured)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: strings.microsoft.connect })).toBeNull()
  })

  it('lists all six destinations, Google marked not available (spec: destinations listed up front)', () => {
    setup()
    const section = screen.getByRole('region', { name: t.destinationsTitle })
    // The list itself; the decorative preview next to it repeats the names.
    const list = within(section).getByRole('list')
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(6)
    for (const d of DESTINATIONS) {
      expect(within(list).getByText(d.name)).toBeInTheDocument()
      expect(within(list).getByText(d.pitch)).toBeInTheDocument()
    }
    // The start page keeps Todoist short; the app explains completed tasks when it is chosen.
    expect(within(list).queryByText(/import completed/i)).not.toBeInTheDocument()
    expect(items[0]).toHaveTextContent(strings.destinations.google.unavailable)
  })

  it('does not mark Google when it is available', () => {
    setup(new FakeMicrosoftAuth(), true)
    expect(screen.queryByText(strings.destinations.google.unavailable)).not.toBeInTheDocument()
  })

  it('states every privacy and cost point with a source link (spec: statements present)', () => {
    setup(new FakeMicrosoftAuth(), false)
    for (const item of Object.values(t.trust)) {
      expect(screen.getByText(item.title)).toBeInTheDocument()
      // setup() renders a build without Google, which shows the files-only variant.
      expect(
        screen.getByText('textFilesOnly' in item ? item.textFilesOnly : item.text),
      ).toBeInTheDocument()
    }
    const link = screen.getByRole('link', { name: t.trust.free.link })
    expect(link).toHaveAttribute('href', SOURCE_URL)
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  })

  it('explains the flow in three steps', () => {
    setup()
    const how = screen.getByRole('region', { name: t.howTitle })
    expect(within(how).getAllByRole('listitem')).toHaveLength(3)
  })

  it('opens a FAQ answer with the keyboard (spec: FAQ by keyboard)', async () => {
    setup()
    const first = t.faq[0]
    const question = screen.getByRole('button', { name: first.q })
    expect(question).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText(first.a)).not.toBeInTheDocument()
    await userEvent.tab()
    while (document.activeElement !== question) await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    expect(question).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(first.a)).toBeVisible()
  })

  it('answers whether To Do is closing, with a link to Microsoft (spec: retirement FAQ)', async () => {
    setup()
    const faq = t.faq[0]
    await userEvent.click(screen.getByRole('button', { name: faq.q }))
    expect(screen.getByText(faq.a)).toBeVisible()
    expect(faq.a).toMatch(/30 June 2027/)
    expect(faq.a).toMatch(/not moved automatically/)
    const links = screen.getAllByRole('link', { name: strings.retirement.link })
    expect(links.every((l) => l.getAttribute('href') === strings.retirement.url)).toBe(true)
    expect(links.length).toBeGreaterThanOrEqual(2) // notice + this answer
  })

  it('keeps the illustration and the preview away from screen readers, with no external assets', () => {
    const { container } = render(
      <StartPage auth={new FakeMicrosoftAuth()} googleAvailable onAccountChange={vi.fn()} />,
    )
    expect(screen.getAllByTestId('migration-illustration')[0]).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    expect(screen.getAllByTestId('app-preview')[0]).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('img, video, iframe')).toHaveLength(0)
    expect(container.innerHTML).not.toMatch(
      /(src|href)="https?:\/\/(?!support\.microsoft\.com)[^"]*\.(png|jpe?g|gif|svg|mp4)/,
    )
  })

  it('does not animate when reduced motion is preferred (spec: reduced motion)', () => {
    const original = window.matchMedia
    window.matchMedia = vi.fn((query: string) => ({
      ...original(query),
      matches: query.includes('reduced-motion'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as typeof window.matchMedia
    try {
      const { container } = render(
        <StartPage auth={new FakeMicrosoftAuth()} googleAvailable onAccountChange={vi.fn()} />,
      )
      expect(container.querySelectorAll('animateMotion')).toHaveLength(0)
    } finally {
      window.matchMedia = original
    }
    const { container } = render(
      <StartPage auth={new FakeMicrosoftAuth()} googleAvailable onAccountChange={vi.fn()} />,
    )
    expect(container.querySelectorAll('animateMotion').length).toBeGreaterThan(0)
  })
})

describe('StartPage copy follows Google availability (files-first-without-google 1.1)', () => {
  const illustrationText = () => screen.getByTestId('migration-illustration').textContent ?? ''

  it('talks about files only when Google Tasks is not available', () => {
    const { container } = render(
      <StartPage
        auth={new FakeMicrosoftAuth()}
        googleAvailable={false}
        onAccountChange={vi.fn()}
      />,
    )
    for (const step of t.how) {
      const shown = 'filesOnly' in step ? step.filesOnly : step
      expect(screen.getByText(shown.text)).toBeInTheDocument()
      if ('filesOnly' in step) expect(screen.queryByText(step.text)).toBeNull()
    }
    for (const item of t.faq) {
      if ('aFilesOnly' in item) expect(screen.queryByText(item.a)).toBeNull()
    }
    // Google is named only in the destinations list (marked not available) and the footer.
    const destinations = screen.getByRole('region', { name: t.destinationsTitle })
    const list = within(destinations).getByRole('list')
    const elsewhere = Array.from(container.querySelectorAll('p, h1, h2, h3, li, text, span'))
      .filter((el) => !list.contains(el) && el.children.length === 0)
      .map((el) => el.textContent ?? '')
      .filter((text) => text.includes('Google') && !text.includes('Not affiliated'))
    expect(elsewhere).toEqual([])
    cleanup()
    setup(new FakeMicrosoftAuth(), false)
    expect(screen.getByText(t.leadFilesOnly)).toBeInTheDocument()
    expect(screen.queryByText(t.lead)).toBeNull()
    expect(screen.getByText(t.trust.browser.textFilesOnly)).toBeInTheDocument()
    expect(screen.getByText(t.how[2]?.filesOnly?.text ?? '')).toBeInTheDocument()
    expect(illustrationText()).not.toContain('Google Tasks')
    expect(illustrationText()).toContain('Todoist')
    // Google is still listed among destinations, marked not available.
    expect(screen.getByText(strings.destinations.google.unavailable)).toBeInTheDocument()
  })

  it('mentions Google Tasks when it is available', () => {
    setup(new FakeMicrosoftAuth(), true)
    expect(screen.getByText(t.lead)).toBeInTheDocument()
    expect(screen.queryByText(t.leadFilesOnly)).toBeNull()
    expect(screen.getByText(t.trust.browser.text)).toBeInTheDocument()
    for (const step of t.how) expect(screen.getByText(step.text)).toBeInTheDocument()
    expect(illustrationText()).toContain('Google Tasks')
  })
})

describe('Contact block (add-author-and-contact 1.2)', () => {
  it('ends the start page with an email link and the author website', () => {
    setup()
    const section = screen.getByRole('region', { name: t.contact.title })
    expect(within(section).getByRole('link', { name: t.contact.email })).toHaveAttribute(
      'href',
      `mailto:${CONTACT_EMAIL}`,
    )
    const site = within(section).getByRole('link', { name: t.contact.site(AUTHOR_NAME) })
    expect(site).toHaveAttribute('href', AUTHOR_URL)
    expect(site).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
  })
})
