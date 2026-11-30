/**
 * Weighted concurrency limit for Microsoft Graph (ADR 0013): Outlook-backed
 * APIs allow 4 concurrent requests per mailbox, and Graph runs up to 4
 * sub-requests of a JSON batch in parallel, so a batch weighs 4.
 * First come, first served: a waiting batch is not overtaken by single
 * requests, so it cannot starve.
 */
export class Gate {
  private readonly capacity: number
  private used = 0
  private readonly waiting: { weight: number; start: () => void }[] = []

  constructor(capacity: number) {
    this.capacity = capacity
  }

  /** Slots in use right now (for tests). */
  get inUse(): number {
    return this.used
  }

  async run<T>(weight: number, task: () => Promise<T>): Promise<T> {
    const w = Math.min(Math.max(1, weight), this.capacity)
    await this.acquire(w)
    try {
      return await task()
    } finally {
      this.release(w)
    }
  }

  private acquire(weight: number): Promise<void> {
    if (this.waiting.length === 0 && this.used + weight <= this.capacity) {
      this.used += weight
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      this.waiting.push({
        weight,
        start: () => {
          this.used += weight
          resolve()
        },
      })
    })
  }

  private release(weight: number): void {
    this.used -= weight
    for (let next = this.waiting[0]; next; next = this.waiting[0]) {
      if (this.used + next.weight > this.capacity) return
      this.waiting.shift()
      next.start()
    }
  }
}
