import { ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { AUTHOR_NAME, AUTHOR_URL, SOURCE_URL } from '../config'
import { strings } from '../strings'
import { ThemeToggle } from '../theme/ThemeToggle'
import { LogoMark } from './LogoMark'

const FOOTER_LINK = 'text-muted-foreground hover:text-foreground transition-colors'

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
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-center gap-2">
              <LogoMark className="size-6" />
              <span className="font-semibold tracking-tight">{strings.appName}</span>
            </span>
            <nav aria-label={strings.footerNav} className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <a href={`${import.meta.env.BASE_URL}privacy.html`} className={FOOTER_LINK}>
                {strings.privacyLink}
              </a>
              <a href={`${import.meta.env.BASE_URL}terms.html`} className={FOOTER_LINK}>
                {strings.termsLink}
              </a>
              <a href={SOURCE_URL} target="_blank" rel="noreferrer" className={FOOTER_LINK}>
                {strings.sourceLink}
              </a>
            </nav>
          </div>
          <div className="text-muted-foreground flex flex-col gap-2 border-t pt-4 text-xs sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-1.5">
              <ShieldCheck aria-hidden className="text-primary size-3.5 shrink-0" />
              {strings.privacy}
            </p>
            <p>
              {strings.madeBy}{' '}
              <a href={AUTHOR_URL} target="_blank" rel="noreferrer" className={FOOTER_LINK}>
                {AUTHOR_NAME}
              </a>
              {' · '}
              {strings.footerFinePrint}
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
