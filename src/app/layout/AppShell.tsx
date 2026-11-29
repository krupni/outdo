import { ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Separator } from '@/components/ui/separator'
import { SOURCE_URL } from '../config'
import { strings } from '../strings'
import { ThemeToggle } from '../theme/ThemeToggle'

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-4">
        <div className="flex items-baseline gap-3">
          <span className="text-lg font-semibold tracking-tight">{strings.appName}</span>
          <span className="text-muted-foreground hidden text-sm sm:inline">{strings.tagline}</span>
        </div>
        <ThemeToggle />
      </header>
      <Separator />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">{children}</main>

      <footer className="border-t">
        <div className="text-muted-foreground mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
            {strings.privacy}
          </p>
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-foreground shrink-0 underline underline-offset-4"
          >
            {strings.sourceLink}
          </a>
        </div>
      </footer>
    </div>
  )
}
