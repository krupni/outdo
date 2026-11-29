import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from './ThemeProvider'
import { ThemeToggle } from './ThemeToggle'
import { THEME_STORAGE_KEY } from './theme'

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  )
}

async function pick(label: string) {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Change theme' }))
  await user.click(await screen.findByRole('menuitemradio', { name: label }))
}

describe('ThemeToggle', () => {
  it('follows the system preference by default (light in tests)', () => {
    renderToggle()
    expect(document.documentElement).not.toHaveClass('dark')
  })

  it('sets the dark class and persists the choice', async () => {
    renderToggle()
    await pick('Dark')
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('removes the dark class when switching back to light', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    renderToggle()
    expect(document.documentElement).toHaveClass('dark')
    await pick('Light')
    expect(document.documentElement).not.toHaveClass('dark')
  })
})
