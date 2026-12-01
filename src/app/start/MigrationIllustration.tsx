import { useReducedMotion } from './useReducedMotion'

/** Rows of the to-do card and the destinations they fly to (decorative, spec: start-page). */
const ROWS = [96, 140, 184, 228]
/** Every destination OutDo offers, with the row its task leaves from. */
const ALL_TARGETS = [
  { row: 0, label: 'Google Tasks', google: true },
  { row: 0, label: 'CSV' },
  { row: 1, label: 'JSON' },
  { row: 2, label: 'Markdown' },
  { row: 3, label: 'iCalendar' },
  { row: 3, label: 'Todoist' },
]
const TARGET_GAP = 48
const CENTER_Y = 164

/**
 * The destinations of this build, spread evenly around the card's middle.
 * Six targets land on y 44…284, five (no Google) on y 68…260.
 */
function targetsFor(google: boolean) {
  const list = ALL_TARGETS.filter((target) => google || !target.google)
  const top = CENTER_Y - ((list.length - 1) * TARGET_GAP) / 2
  return list.map((target, i) => ({ ...target, y: top + i * TARGET_GAP }))
}

const rowY = (row: number) => ROWS[row] ?? ROWS[0] ?? 0
const path = (fromY: number, toY: number) => `M 196 ${fromY} C 250 ${fromY}, 236 ${toY}, 290 ${toY}`

/**
 * Tasks leaving a to-do list for their new homes. Inline SVG only (no
 * assets, CSP unchanged); hidden from assistive technology; no motion when
 * the user prefers reduced motion.
 */
export function MigrationIllustration({
  google = true,
  className,
}: {
  /** False in builds without Google Tasks: only file formats are shown. */
  google?: boolean
  className?: string
}) {
  const still = useReducedMotion()
  const targets = targetsFor(google)
  return (
    <svg
      viewBox="0 0 440 320"
      aria-hidden
      focusable="false"
      data-testid="migration-illustration"
      className={className}
    >
      {/* paths */}
      {targets.map((target) => (
        <path
          key={target.label}
          d={path(rowY(target.row), target.y)}
          className="stroke-primary/35 fill-none"
          strokeWidth="2"
          strokeDasharray="4 6"
        />
      ))}

      {/* to-do card */}
      <rect x="20" y="52" width="176" height="224" rx="18" className="fill-card stroke-border" />
      <rect x="40" y="68" width="70" height="8" rx="4" className="fill-foreground/70" />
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
      {targets.map((target) => (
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
        targets.map((target, i) => (
          <circle key={target.label} r="7" opacity="0" className="fill-primary">
            <animateMotion
              dur="3.3s"
              begin={`${i * 0.55}s`}
              repeatCount="indefinite"
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.4 0 0.2 1"
              path={path(rowY(target.row), target.y)}
            />
            <animate
              attributeName="opacity"
              values="0;1;1;0"
              keyTimes="0;0.15;0.85;1"
              dur="3.3s"
              begin={`${i * 0.55}s`}
              repeatCount="indefinite"
            />
          </circle>
        ))}
    </svg>
  )
}
