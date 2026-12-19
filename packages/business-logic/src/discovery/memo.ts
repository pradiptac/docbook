/**
 * Small in-process cache for public read models (counts, directory lists).
 * Each server process keeps its own copy for `ttlMs`; concurrent callers
 * share one load. Failed loads are not cached.
 */
export function ttlCache<T>(ttlMs: number) {
  const store = new Map<string, { at: number; value: T }>();
  const inflight = new Map<string, Promise<T>>();
  return {
    async get(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
      const hit = store.get(key);
      if (hit && now - hit.at < ttlMs) return hit.value;
      const running = inflight.get(key);
      if (running) return running;
      const p = load()
        .then((value) => {
          store.set(key, { at: now, value });
          return value;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
      return p;
    },
    clear() {
      store.clear();
    },
  };
}

export const HOUR_MS = 60 * 60 * 1000;
