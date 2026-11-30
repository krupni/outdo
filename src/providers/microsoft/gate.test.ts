import { describe, expect, it } from 'vitest'
import { deferred } from '../../core/testing/fakes'
import { Gate } from './gate'

describe('Gate (task 4.3)', () => {
  it('never runs more than its capacity, counting weights', async () => {
    const gate = new Gate(4)
    let peak = 0
    const work = (weight: number) =>
      gate.run(weight, async () => {
        peak = Math.max(peak, gate.inUse)
        await new Promise((r) => setTimeout(r, 1))
      })
    await Promise.all([work(1), work(4), work(1), work(1), work(4), work(1), work(1), work(1)])
    expect(peak).toBeLessThanOrEqual(4)
    expect(gate.inUse).toBe(0)
  })

  it('serves in order, so a waiting batch is not overtaken by single requests', async () => {
    const gate = new Gate(4)
    const order: string[] = []
    const hold = deferred()
    const first = gate.run(1, async () => {
      order.push('single-1')
      await hold.promise
    })
    const batch = gate.run(4, async () => {
      order.push('batch')
    })
    const later = gate.run(1, async () => {
      order.push('single-2')
    })
    await Promise.resolve()
    expect(order).toEqual(['single-1'])
    hold.resolve()
    await Promise.all([first, batch, later])
    expect(order).toEqual(['single-1', 'batch', 'single-2'])
  })

  it('releases the slot when the task fails', async () => {
    const gate = new Gate(1)
    await expect(gate.run(1, async () => Promise.reject(new Error('x')))).rejects.toThrow('x')
    await expect(gate.run(1, async () => 'ok')).resolves.toBe('ok')
  })
})
