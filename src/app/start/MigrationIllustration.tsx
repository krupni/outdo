import { useReducedMotion } from './useReducedMotion'

/** Rows of the to-do card and the destinations they fly to (decorative, spec: start-page). */
const ROWS = [78, 118, 158, 198]
const TARGETS = [
  { y: 62, label: 'Google Tasks' },
  { y: 118, label: 'CSV' },
  { y: 174, label: 'Markdown' },
  { y: 230, label: 'iCalendar' },
]

const path = (fromY: number, toY: number) => `M 196 ${fromY} C 250 ${fromY}, 236 ${toY}, 290 ${toY}`

/**
 * Tasks leaving a to-do list for their new homes. Inline SVG only (no
 * assets, CSP unchanged); hidden from assistive technology; no motion when
 * the user prefers reduced motion.
 */
export function MigrationIllustration({ className }: { className?: string }) {
  const still = useReducedMotion()
  return (
    <svg
      viewBox="0 0 440 300"
      aria-hidden
      focusable="false"
      data-testid="migration-illustration"
      className={className}
    >
      {/* paths */}
      {ROWS.map((y, i) => (
        <path
          key={y}
          d={path(y, TARGETS[i]?.y ?? y)}
          className="stroke-primary/35 fill-none"
          strokeWidth="2"
          strokeDasharray="4 6"
        />
      ))}

      {/* to-do card */}
      <rect x="20" y="36" width="176" height="228" rx="18" className="fill-card stroke-border" />
      <rect x="40" y="52" width="70" height="8" rx="4" className="fill-foreground/70" />
      {ROWS.map((y, i) => (
        <g key={y}>
          <circle cx="50" cy={y} r="9" className="stroke-primary fill-none" strokeWidth="2.5" />
          {i === 1 && (
            <path
              d={`M 45 ${y} l 3.5 3.5 l 6.5 -7`}
              className="stroke-primary fill-none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <rect
            x="68"
            y={y - 4}
            width={[96, 72, 110, 84][i]}
            height="8"
            rx="4"
            className="fill-muted-foreground/40"
          />
        </g>
      ))}

      {/* destinations */}
      {TARGETS.map((target) => (
        <g key={target.label}>
          <rect
            x="290"
            y={target.y - 20}
            width="130"
            height="40"
            rx="12"
            className="fill-card stroke-border"
          />
          <circle cx="310" cy={target.y} r="6" className="fill-primary/80" />
          <text
            x="324"
            y={target.y + 5}
            className="fill-foreground text-[13px] font-medium"
            fontFamily="inherit"
          >
            {target.label}
          </text>
        </g>
      ))}

      {/* tasks on their way */}
      {!still &&
        ROWS.map((y, i) => (
          <circle key={y} r="7" opacity="0" className="fill-primary">
            <animateMotion
              dur="3.2s"
              begin={`${i * 0.8}s`}
              repeatCount="indefinite"
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.4 0 0.2 1"
              path={path(y, TARGETS[i]?.y ?? y)}
            />
            <animate
              attributeName="opacity"
              values="0;1;1;0"
              keyTimes="0;0.15;0.85;1"
              dur="3.2s"
              begin={`${i * 0.8}s`}
              repeatCount="indefinite"
            />
          </circle>
        ))}
    </svg>
  )
}
