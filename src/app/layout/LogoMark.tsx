import { cn } from '@/lib/utils'

/** The favicon's mark in the brand color: the "O" of OutDo with a way out. Decorative. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={cn('size-7', className)}>
      <rect width="120" height="120" rx="30" className="fill-primary" />
      <g
        className="stroke-primary-foreground"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d="M67.43 78.38A24 24 0 1 1 67.43 41.62" />
        <path d="M60 60h32M80 48l12 12-12 12" />
      </g>
    </svg>
  )
}
