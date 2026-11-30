import type { Provider } from '@/core/domain'

/** "We are waiting before trying again" — from the HTTP clients' retry loop. */
export interface WaitNotice {
  provider: Provider
  /** throttled: the provider asked us to slow down; transient: a network or server hiccup. */
  reason: 'throttled' | 'transient'
  delayMs: number
}

/**
 * The latest wait reported by any HTTP client, cleared when the wait is over
 * (spec: microsoft-todo-source "Throttled by the server"). A tiny external
 * store for `useSyncExternalStore` (ADR 0006); holds no task content.
 */
export class WaitNotices {
  private current: WaitNotice | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly listeners = new Set<() => void>()

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): WaitNotice | undefined => this.current

  report(notice: WaitNotice): void {
    clearTimeout(this.timer)
    this.current = { provider: notice.provider, reason: notice.reason, delayMs: notice.delayMs }
    this.emit()
    this.timer = setTimeout(() => {
      this.current = undefined
      this.emit()
    }, notice.delayMs)
  }

  private emit() {
    for (const listener of this.listeners) listener()
  }
}
