import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SOURCE_URL } from '../config'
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
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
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
    const items = within(section).getAllByRole('listitem')
    expect(items).toHaveLength(6)
    for (const d of Object.values(strings.destinations)) {
      expect(within(section).getByText(d.name)).toBeInTheDocument()
      expect(within(section).getByText(d.hint)).toBeInTheDocument()
    }
    expect(items[0]).toHaveTextContent(strings.destinations.google.unavailable)
  })

  it('does not mark Google when it is available', () => {
    setup(new FakeMicrosoftAuth(), true)
    expect(screen.queryByText(strings.destinations.google.unavailable)).not.toBeInTheDocument()
  })

  it('states every privacy and cost point with a source link (spec: statements present)', () => {
    setup()
    for (const item of Object.values(t.trust)) {
      expect(screen.getByText(item.title)).toBeInTheDocument()
      expect(screen.getByText(item.text)).toBeInTheDocument()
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
})
