export type Theme = 'light' | 'dark' | 'system'

/** localStorage key; also read by public/theme-init.js before React loads. */
export const THEME_STORAGE_KEY = 'relist-theme'

export function readStoredTheme(): Theme {
  const value = localStorage.getItem(THEME_STORAGE_KEY)
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system'
}

export function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function applyTheme(theme: Theme): void {
  const dark = theme === 'dark' || (theme === 'system' && systemPrefersDark())
  document.documentElement.classList.toggle('dark', dark)
}
