// Applies the saved theme before first paint to avoid a light flash in dark
// mode. Kept as an external file because the CSP forbids inline scripts.
// Must stay in sync with src/app/theme/theme.ts.
;(() => {
  try {
    const stored = localStorage.getItem('relist-theme')
    const dark =
      stored === 'dark' ||
      (stored !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
  } catch {
    // localStorage may be unavailable (privacy mode); fall back to light.
  }
})()
