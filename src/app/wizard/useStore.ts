import { useSyncExternalStore } from 'react'

/** Anything with subscribe/getSnapshot: the engine's session and discovery (ADR 0006). */
export interface Store<T> {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => T
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
