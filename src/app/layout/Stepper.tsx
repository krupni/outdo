import { cn } from '@/lib/utils'
import { strings } from '../strings'

export interface Step {
  id: string
  label: string
}

interface StepperProps {
  steps: readonly Step[]
  /** Index of the current step; steps after it are shown as disabled. */
  current: number
}

export function Stepper({ steps, current }: StepperProps) {
  return (
    <nav aria-label={strings.steps.label}>
      <ol className="flex flex-wrap gap-x-6 gap-y-3">
        {steps.map((step, index) => {
          const state = index < current ? 'done' : index === current ? 'current' : 'upcoming'
          return (
            <li
              key={step.id}
              aria-current={state === 'current' ? 'step' : undefined}
              aria-disabled={state === 'upcoming' || undefined}
              className={cn(
                'flex items-center gap-2 text-sm',
                state === 'upcoming' ? 'text-muted-foreground' : 'text-foreground',
              )}
            >
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full border text-xs font-medium',
                  state === 'current' && 'border-primary bg-primary text-primary-foreground',
                  state === 'done' && 'border-primary text-primary',
                )}
              >
                {index + 1}
              </span>
              {step.label}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
