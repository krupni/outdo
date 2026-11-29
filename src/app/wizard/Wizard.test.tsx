import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { SourceList } from '@/core/domain'
import type { Account, AuthProvider } from '@/core/ports'
import { FakeSourceReader } from '@/core/testing/fakes'
import { App } from '../App'
import { strings } from '../strings'

class FakeAuth implements AuthProvider {
  readonly provider = 'microsoft' as const
  account: Account | undefined
  currentAccount() {
    return this.account
  }
  async signIn() {
    this.account = { id: 'a1', label: 'anna@outlook.com' }
    return this.account
  }
  async signOut() {
    this.account = undefined
  }
}

const lists: SourceList[] = [{ id: 'L1', name: 'Groceries', kind: 'regular', shared: false }]

describe('Wizard', () => {
  it('goes from connecting Microsoft to choosing lists to the Google step (spec: guided steps)', async () => {
    const services = {
      microsoft: new FakeAuth(),
      todoReader: new FakeSourceReader(lists, { L1: [] }),
    }
    render(<App services={services} />)

    const steps = screen.getAllByRole('listitem')
    expect(steps[0]).toHaveAttribute('aria-current', 'step')
    expect(screen.queryByRole('button', { name: strings.wizard.continue })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: strings.microsoft.connect }))
    await userEvent.click(await screen.findByRole('button', { name: strings.wizard.continue }))

    expect(await screen.findByText('Groceries')).toBeInTheDocument()
    await screen.findByText(strings.chooseLists.summary(1, 0))
    await userEvent.click(screen.getByRole('button', { name: strings.wizard.continue }))

    expect(screen.getByText(strings.connectGoogle.title)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: strings.wizard.back }))
    expect(screen.getByText('Groceries')).toBeInTheDocument()
  })

  it('opens the export from the list selection without Google (spec: export without Google)', async () => {
    const services = {
      microsoft: new FakeAuth(),
      todoReader: new FakeSourceReader(lists, { L1: [] }),
    }
    render(<App services={services} />)
    await userEvent.click(screen.getByRole('button', { name: strings.microsoft.connect }))
    await userEvent.click(await screen.findByRole('button', { name: strings.wizard.continue }))
    await screen.findByText(strings.chooseLists.summary(1, 0))

    await userEvent.click(screen.getByRole('button', { name: strings.export.download }))
    expect(screen.getByText(strings.export.title)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: strings.wizard.back }))
    expect(screen.getByText('Groceries')).toBeInTheDocument()
  })
})
