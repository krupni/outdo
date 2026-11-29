/**
 * Migration engine lifecycle (ADR 0005). The table below is the single source
 * of truth: any (status, event) pair not listed is illegal.
 *
 *   idle → reading → ready → running ⇄ paused
 *                               │  ⇅
 *                               │  needsReauth
 *                               ↓
 *                      done | cancelled | failed
 */

export type EngineStatus =
  | 'idle'
  | 'reading'
  | 'ready'
  | 'running'
  | 'paused'
  | 'needsReauth'
  | 'done'
  | 'cancelled'
  | 'failed'

export type EngineEvent =
  /** Read the selected lists' tasks and build a plan. */
  | 'load'
  | 'loaded'
  | 'loadFailed'
  /** The user confirmed the review step. */
  | 'start'
  | 'pause'
  | 'resume'
  /** A provider rejected the token mid-run. */
  | 'authRequired'
  | 'cancel'
  /** Every operation was attempted. */
  | 'finish'
  /** The run cannot continue (e.g. unexpected error). */
  | 'fail'
  | 'retryFailed'
  | 'reset'

export const TRANSITIONS: Readonly<
  Record<EngineStatus, Readonly<Partial<Record<EngineEvent, EngineStatus>>>>
> = {
  idle: { load: 'reading' },
  reading: { loaded: 'ready', loadFailed: 'failed' },
  ready: { start: 'running', load: 'reading', reset: 'idle' },
  running: {
    pause: 'paused',
    authRequired: 'needsReauth',
    cancel: 'cancelled',
    finish: 'done',
    fail: 'failed',
  },
  paused: { resume: 'running', cancel: 'cancelled' },
  needsReauth: { resume: 'running', cancel: 'cancelled' },
  done: { retryFailed: 'running', reset: 'idle' },
  cancelled: { reset: 'idle' },
  failed: { load: 'reading', reset: 'idle' },
}

export class IllegalTransitionError extends Error {
  override readonly name = 'IllegalTransitionError'
  readonly status: EngineStatus
  readonly event: EngineEvent

  constructor(status: EngineStatus, event: EngineEvent) {
    super(`Cannot "${event}" while ${status}`)
    this.status = status
    this.event = event
  }
}

export function canTransition(status: EngineStatus, event: EngineEvent): boolean {
  return TRANSITIONS[status][event] !== undefined
}

export function transition(status: EngineStatus, event: EngineEvent): EngineStatus {
  const next = TRANSITIONS[status][event]
  if (!next) throw new IllegalTransitionError(status, event)
  return next
}
