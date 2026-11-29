import { describe, expect, it } from 'vitest'
import {
  canTransition,
  type EngineEvent,
  type EngineStatus,
  IllegalTransitionError,
  TRANSITIONS,
  transition,
} from './state-machine'

const ALLOWED: Array<[EngineStatus, EngineEvent, EngineStatus]> = [
  ['idle', 'load', 'reading'],
  ['reading', 'loaded', 'ready'],
  ['reading', 'loadFailed', 'failed'],
  ['ready', 'start', 'running'],
  ['ready', 'load', 'reading'],
  ['ready', 'reset', 'idle'],
  ['running', 'pause', 'paused'],
  ['running', 'authRequired', 'needsReauth'],
  ['running', 'cancel', 'cancelled'],
  ['running', 'finish', 'done'],
  ['running', 'fail', 'failed'],
  ['paused', 'resume', 'running'],
  ['paused', 'cancel', 'cancelled'],
  ['needsReauth', 'resume', 'running'],
  ['needsReauth', 'cancel', 'cancelled'],
  ['done', 'retryFailed', 'running'],
  ['done', 'reset', 'idle'],
  ['cancelled', 'reset', 'idle'],
  ['failed', 'load', 'reading'],
  ['failed', 'reset', 'idle'],
]

const STATUSES = Object.keys(TRANSITIONS) as EngineStatus[]
const EVENTS: EngineEvent[] = [
  'load',
  'loaded',
  'loadFailed',
  'start',
  'pause',
  'resume',
  'authRequired',
  'cancel',
  'finish',
  'fail',
  'retryFailed',
  'reset',
]

describe('engine state machine', () => {
  it.each(ALLOWED)('%s --%s--> %s', (from, event, to) => {
    expect(canTransition(from, event)).toBe(true)
    expect(transition(from, event)).toBe(to)
  })

  it('rejects every other (status, event) pair', () => {
    const allowed = new Set(ALLOWED.map(([from, event]) => `${from}:${event}`))
    let rejected = 0
    for (const status of STATUSES) {
      for (const event of EVENTS) {
        if (allowed.has(`${status}:${event}`)) continue
        expect(canTransition(status, event)).toBe(false)
        expect(() => transition(status, event)).toThrow(IllegalTransitionError)
        rejected++
      }
    }
    expect(rejected).toBe(STATUSES.length * EVENTS.length - ALLOWED.length)
  })

  it('cannot write before the review step is confirmed', () => {
    for (const status of ['idle', 'reading'] as const) {
      expect(canTransition(status, 'start')).toBe(false)
    }
  })

  it('explains illegal transitions', () => {
    expect(() => transition('done', 'pause')).toThrow('Cannot "pause" while done')
  })
})
