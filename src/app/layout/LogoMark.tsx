import { cn } from '@/lib/utils'

/** The favicon's shape in the brand color; decorative next to the wordmark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <g className="stroke-primary-foreground" strokeWidth="2.5" strokeLinecap="round" fill="none">
        <path d="M8 11h9M8 16h7M8 21h9" />
        <path d="M20 13l4 3-4 3" strokeLinejoin="round" />
      </g>
    </svg>
  )
}
