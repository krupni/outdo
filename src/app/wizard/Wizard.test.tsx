import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { SourceList } from '@/core/domain'
import { FakeJournal, FakeSourceReader, FakeTargetWriter } from '@/core/testing/fakes'
import { App } from '../App'
import type { Services } from '../composition'
import { strings } from '../strings'
import { FakeGoogleAuth, FakeMicrosoftAuth } from '../testing/fakeAuth'

const lists: SourceList[] = [{ id: 'L1', name: 'Groceries', kind: 'regular', shared: false }]
const anna = { id: 'a1', label: 'anna@example.com' }

function services(extra: Partial<Services> = {}): Services {
  return {
    microsoft: new FakeMicrosoftAuth(),
    todoReader: new FakeSourceReader(lists, { L1: [] }),
    ...extra,
  }
}

const connect = () =>
  userEvent.click(screen.getByRole('button', { name: strings.microsoft.connect }))

describe('Wizard (task 6.1)', () => {
  it('goes from the start page to the lists and back on disconnect', async () => {
    render(<App services={services()} />)
    expect(screen.getByRole('heading', { level: 1, name: strings.start.headline })).toBeVisible()
    expect(screen.queryByRole('navigation', { name: strings.steps.label })).not.toBeInTheDocument()

    await connect()
    const heading = await screen.findByRole('heading', { level: 1, name: strings.choose.title })
    expect(heading).toHaveFocus()
    expect(await screen.findByText('Groceries')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: strings.microsoft.disconnect }))
    expect(
      await screen.findByRole('heading', { level: 1, name: strings.start.headline }),
    ).toHaveFocus()
  })

  it('lands on the lists after a reload while signed in (spec: already connected)', async () => {
    render(<App services={services({ microsoft: new FakeMicrosoftAuth(anna) })} />)
    expect(screen.getByRole('heading', { level: 1, name: strings.choose.title })).toBeVisible()
    expect(screen.queryByText(strings.start.headline)).not.toBeInTheDocument()
  })

  it('never shows a step indicator on the file path (spec: file path)', async () => {
    render(<App services={services({ microsoft: new FakeMicrosoftAuth(anna) })} />)
    await screen.findByText(strings.chooseLists.summary(1, 0))
    await userEvent.click(screen.getByRole('button', { name: strings.choose.download('CSV') }))
    await screen.findByRole('status')
    expect(screen.queryByRole('navigation', { name: strings.steps.label })).not.toBeInTheDocument()
  })

  it('shows the Google steps with connect Google current (spec: Google path)', async () => {
    render(
      <App
        services={services({
          microsoft: new FakeMicrosoftAuth(anna),
          google: new FakeGoogleAuth(),
          tasksWriter: new FakeTargetWriter(),
          journal: new FakeJournal(),
          clock: { now: () => Date.now() },
        })}
      />,
    )
    await screen.findByText(strings.chooseLists.summary(1, 0))
    await userEvent.click(screen.getByRole('radio', { name: /^Google Tasks/ }))
    await userEvent.click(screen.getByRole('button', { name: strings.choose.continueToGoogle }))

    const nav = screen.getByRole('navigation', { name: strings.steps.label })
    const steps = nav.querySelectorAll('li')
    expect([...steps].map((s) => s.textContent)).toEqual([
      `1${strings.steps.connectGoogle}`,
      `2${strings.steps.review}`,
      `3${strings.steps.migrate}`,
      `4${strings.steps.report}`,
    ])
    expect(steps[0]).toHaveAttribute('aria-current', 'step')
    expect(
      await screen.findByRole('heading', { level: 1, name: strings.connectGoogle.title }),
    ).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: strings.wizard.back }))
    expect(screen.getByText('Groceries')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^Google Tasks/ })).toBeChecked()
  })
})
