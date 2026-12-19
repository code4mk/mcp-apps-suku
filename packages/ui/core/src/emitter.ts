import type { SukuUnsubscribe } from "./types.js";

/**
 * Minimal typed event fan-out.
 *
 * Listeners are snapshotted before dispatch, so a handler that
 * subscribes or unsubscribes during dispatch does not affect the
 * current round. A throwing listener must not prevent the others
 * from running, nor propagate into protocol code.
 */
export class Emitter<EventMap extends Record<string, unknown>> {
  readonly #listeners = new Map<keyof EventMap, Set<(payload: never) => void>>();

  on<K extends keyof EventMap>(
    event: K,
    handler: (payload: EventMap[K]) => void,
  ): SukuUnsubscribe {
    let set = this.#listeners.get(event);
    if (!set) {
      set = new Set();
      this.#listeners.set(event, set);
    }
    const erased = handler as (payload: never) => void;
    set.add(erased);

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      set.delete(erased);
      if (set.size === 0) this.#listeners.delete(event);
    };
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const set = this.#listeners.get(event);
    if (!set || set.size === 0) return;

    for (const handler of [...set]) {
      try {
        (handler as (value: EventMap[K]) => void)(payload);
      } catch (error) {
        queueMicrotask(() => {
          throw error;
        });
      }
    }
  }

  listenerCount(event: keyof EventMap): number {
    return this.#listeners.get(event)?.size ?? 0;
  }

  clear(): void {
    this.#listeners.clear();
  }
}
