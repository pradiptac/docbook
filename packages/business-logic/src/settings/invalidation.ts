import { getRedisConnection } from "@docbook/queue";

/**
 * Cross-process settings invalidation. Each server and worker process keeps
 * its own settings cache; a change made in one process is announced on a
 * Redis channel so every other process drops its copy at once. Without Redis
 * (or while it is down) the cache TTL is the fallback.
 */

export const SETTINGS_CHANNEL = "docbook:settings:changed";
/** Message meaning "drop every cached setting". */
const ALL = "*";
const PUBLISH_TIMEOUT_MS = 500;

type Listener = (key: string | null) => void;

type Subscriber = {
  status?: string;
  stream?: { unref?: () => void };
  on(event: string, fn: (...args: unknown[]) => void): unknown;
  subscribe(channel: string): Promise<unknown>;
  disconnect(): void;
};

type Publisher = { status?: string; publish(channel: string, message: string): Promise<unknown> };

type Source = {
  publisher: () => Publisher | null;
  subscriber: () => Subscriber | null;
};

const defaultSource: Source = {
  publisher: () => getRedisConnection() as unknown as Publisher | null,
  subscriber: () => {
    const base = getRedisConnection();
    // A subscribed connection can't run other commands: use its own one.
    return base ? (base.duplicate() as unknown as Subscriber) : null;
  },
};

let source: Source = defaultSource;
let subscriber: Subscriber | null | undefined;
const listeners = new Set<Listener>();

function deliver(key: string | null) {
  for (const fn of listeners) {
    try {
      fn(key);
    } catch {
      // A broken listener must not stop the others.
    }
  }
}

/**
 * Start listening for changes made by other processes (once per process).
 * Safe to call on every read: it only does work the first time.
 */
export function listenForSettingChanges(onChange: Listener): void {
  listeners.add(onChange);
  if (subscriber !== undefined) return;
  try {
    subscriber = source.subscriber();
  } catch {
    subscriber = null;
  }
  if (!subscriber) return;
  const sub = subscriber;
  // Never keep a process (script, test) alive just to listen.
  sub.on("connect", () => sub.stream?.unref?.());
  // After a (re)connect, messages sent while away were missed: start fresh.
  sub.on("ready", () => deliver(null));
  sub.on("message", (channel, message) => {
    if (channel !== SETTINGS_CHANNEL) return;
    deliver(message === ALL || typeof message !== "string" ? null : message);
  });
  sub.on("error", () => {});
  void sub.subscribe(SETTINGS_CHANNEL).catch(() => {});
}

/** Tell every other process that a setting (or, with no key, all) changed. */
export async function announceSettingChange(key?: string): Promise<void> {
  let redis: Publisher | null;
  try {
    redis = source.publisher();
  } catch {
    return;
  }
  if (!redis || redis.status === "end") return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      redis.publish(SETTINGS_CHANNEL, key ?? ALL),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("settings: publish timeout")), PUBLISH_TIMEOUT_MS);
      }),
    ]);
  } catch {
    // Redis down: other processes fall back to the cache TTL.
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Test helper: swap the Redis connections and forget the listener state. */
export function setSettingsRedisForTests(next: Partial<Source> | null): void {
  subscriber?.disconnect();
  subscriber = undefined;
  listeners.clear();
  source = next ? { ...defaultSource, ...next } : defaultSource;
}
