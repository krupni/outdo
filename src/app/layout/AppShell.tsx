import { ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { SOURCE_URL } from '../config'
import { strings } from '../strings'
import { ThemeToggle } from '../theme/ThemeToggle'
import { LogoMark } from './LogoMark'

/** Header, main area and footer. Each screen sets its own content width. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="bg-background/80 supports-backdrop-filter:bg-background/60 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3">
          <a href={import.meta.env.BASE_URL} className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-lg font-semibold tracking-tight">{strings.appName}</span>
          </a>
          <ThemeToggle />
        </div>
      </header>

      <main className="w-full flex-1">{children}</main>

      <footer className="border-t">
        <div className="text-muted-foreground mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2">
            <ShieldCheck aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
            {strings.privacy}
          </p>
          <nav aria-label={strings.footerNav} className="flex shrink-0 gap-4">
            <a
              href={`${import.meta.env.BASE_URL}privacy.html`}
              className="hover:text-foreground underline underline-offset-4"
            >
              {strings.privacyLink}
            </a>
            <a
              href={`${import.meta.env.BASE_URL}terms.html`}
              className="hover:text-foreground underline underline-offset-4"
            >
              {strings.termsLink}
            </a>
            <a
              href={SOURCE_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground underline underline-offset-4"
            >
              {strings.sourceLink}
            </a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
