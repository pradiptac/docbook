import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { SETTINGS_CHANNEL, setSettingsRedisForTests } from "./invalidation";
import { bustSettingCache, getSystemSetting, upsertSystemSetting } from "./service";

/** A tiny in-memory Redis pub/sub shared by "processes" in this test. */
function fakeBus() {
  const handlers: Record<string, Array<(...args: unknown[]) => void>> = {};
  const subscriber = {
    status: "ready",
    on: vi.fn((event: string, fn: (...args: unknown[]) => void) => {
      (handlers[event] ??= []).push(fn);
      return subscriber;
    }),
    subscribe: vi.fn(async () => 1),
    disconnect: vi.fn(),
  };
  const published: Array<[string, string]> = [];
  const publisher = {
    status: "ready",
    publish: vi.fn(async (channel: string, message: string) => {
      published.push([channel, message]);
      for (const fn of handlers.message ?? []) fn(channel, message);
      return 1;
    }),
  };
  const emit = (event: string, ...args: unknown[]) => {
    for (const fn of handlers[event] ?? []) fn(...args);
  };
  return { subscriber, publisher, published, emit };
}

function fakeDb(values: Record<string, string | null>) {
  const findUnique = vi.fn(async ({ where }: { where: { key: string } }) =>
    where.key in values ? { key: where.key, value: values[where.key], isSecret: false, secretValue: null } : null,
  );
  const db = {
    systemSetting: {
      findUnique,
      upsert: vi.fn(async ({ create }: { create: { key: string; value: string | null } }) => {
        values[create.key] = create.value;
        return { id: `id-${create.key}`, ...create };
      }),
    },
    auditLog: { create: vi.fn(async () => ({})) },
  } as unknown as PrismaClient;
  return { db, findUnique };
}

describe("settings cache invalidation across processes", () => {
  let bus: ReturnType<typeof fakeBus>;

  beforeEach(async () => {
    bus = fakeBus();
    setSettingsRedisForTests({ publisher: () => bus.publisher, subscriber: () => bus.subscriber });
    await bustSettingCache();
  });

  afterEach(() => setSettingsRedisForTests(null));

  it("subscribes once and drops a key when another process announces it", async () => {
    const values: Record<string, string | null> = { "platform.name": "Old" };
    const { db, findUnique } = fakeDb(values);
    expect((await getSystemSetting(db, "platform.name")).value).toBe("Old");
    expect((await getSystemSetting(db, "platform.name")).value).toBe("Old");
    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(bus.subscriber.subscribe).toHaveBeenCalledWith(SETTINGS_CHANNEL);

    // Another process saved a new value and announced it.
    values["platform.name"] = "New";
    bus.emit("message", SETTINGS_CHANNEL, "platform.name");
    expect((await getSystemSetting(db, "platform.name")).value).toBe("New");
    expect(findUnique).toHaveBeenCalledTimes(2);
    expect(bus.subscriber.subscribe).toHaveBeenCalledTimes(1);
  });

  it("ignores other channels and clears everything on '*' or a reconnect", async () => {
    const { db, findUnique } = fakeDb({ a: "1", b: "2" });
    await getSystemSetting(db, "a");
    await getSystemSetting(db, "b");
    bus.emit("message", "other", "a");
    await getSystemSetting(db, "a");
    expect(findUnique).toHaveBeenCalledTimes(2);
    bus.emit("message", SETTINGS_CHANNEL, "*");
    await getSystemSetting(db, "a");
    await getSystemSetting(db, "b");
    expect(findUnique).toHaveBeenCalledTimes(4);
    bus.emit("ready");
    await getSystemSetting(db, "b");
    expect(findUnique).toHaveBeenCalledTimes(5);
  });

  it("announces a saved setting before returning", async () => {
    const { db } = fakeDb({});
    await upsertSystemSetting(db, { category: "general", key: "platform.name", value: "X", actorId: "u1" });
    expect(bus.published).toContainEqual([SETTINGS_CHANNEL, "platform.name"]);
    await bustSettingCache();
    expect(bus.published).toContainEqual([SETTINGS_CHANNEL, "*"]);
  });

  it("still saves when Redis is down (TTL fallback)", async () => {
    bus.publisher.publish.mockImplementation(async () => {
      throw new Error("redis down");
    });
    const { db } = fakeDb({});
    await expect(
      upsertSystemSetting(db, { category: "general", key: "k", value: "v", actorId: "u1" }),
    ).resolves.toBeTruthy();
  });
});

describe("settings cache without Redis", () => {
  beforeEach(() => setSettingsRedisForTests({ publisher: () => null, subscriber: () => null }));
  afterEach(() => setSettingsRedisForTests(null));

  it("drops the local copy on save", async () => {
    const values: Record<string, string | null> = { k: "1" };
    const { db, findUnique } = fakeDb(values);
    expect((await getSystemSetting(db, "k")).value).toBe("1");
    await upsertSystemSetting(db, { category: "general", key: "k", value: "2", actorId: "u1" });
    expect((await getSystemSetting(db, "k")).value).toBe("2");
    expect(findUnique).toHaveBeenCalledTimes(3);
  });
});
