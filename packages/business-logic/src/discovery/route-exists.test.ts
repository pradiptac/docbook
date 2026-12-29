import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@docbook/database";
import {
  STATIC_SIBLINGS,
  cachedPublicRouteExists,
  publicRouteCacheKey,
  publicRouteExists,
  publicRouteFor,
  resetRouteExistsCache,
} from "./route-exists";

describe("publicRouteFor", () => {
  it("knows the medical tourism pages, which exist only while switched on", async () => {
    for (const p of ["/for-travel-partners", "/patient/medical-tourism", "/patient/medical-tourism/new", "/patient/medical-tourism/x/edit", "/coordinator/tourism", "/coordinator/tourism/x", "/doctor/shared-records", "/doctor/travel-requests", "/clinic/travel-requests", "/partner/tourism", "/partner/tourism/business", "/admin/travel-partners"]) {
      expect(publicRouteFor(p), p).toEqual({ kind: "tourism" });
    }
    for (const p of ["/patient", "/patient/medical-tourism-guide", "/coordinator", "/coordinator/account", "/partner", "/partner/account", "/admin/users"]) {
      expect(publicRouteFor(p), p).toBeNull();
    }
    for (const [value, exists] of [["true", true], ["false", false], [null, false]] as const) {
      const db = { systemSetting: { findUnique: async () => (value === null ? null : { value }) } } as unknown as PrismaClient;
      expect(await publicRouteExists(db, { kind: "tourism" }), String(value)).toBe(exists);
    }
  });

  it("maps each public dynamic route family", () => {
    expect(publicRouteFor("/doctor/asha-rao")).toEqual({ kind: "doctor", slug: "asha-rao" });
    expect(publicRouteFor("/clinic/city-care/")).toEqual({ kind: "clinic", slug: "city-care" });
    expect(publicRouteFor("/book/asha-rao")).toEqual({ kind: "book", slug: "asha-rao" });
    expect(publicRouteFor("/pages/about")).toEqual({ kind: "page", slug: "about" });
    expect(publicRouteFor("/questions/why")).toEqual({ kind: "question", slug: "why" });
    expect(publicRouteFor("/health/sleep")).toEqual({ kind: "article", slug: "sleep" });
    expect(publicRouteFor("/lab-tests/cbc")).toEqual({ kind: "labTest", slug: "cbc" });
    expect(publicRouteFor("/lab-tests")).toEqual({ kind: "labsIndex" });
    expect(publicRouteFor("/doctors/pune/cardiology")).toEqual({ kind: "citySpeciality", city: "pune", speciality: "cardiology" });
    expect(publicRouteFor("/india/maharashtra/pune")).toEqual({ kind: "cityHub", state: "maharashtra", city: "pune" });
    expect(publicRouteFor("/lobby/city-care/main")).toEqual({ kind: "lobby", clinic: "city-care", branch: "main" });
    expect(publicRouteFor("/embed/book/asha-rao")).toEqual({ kind: "embedDoctor", slug: "asha-rao" });
    expect(publicRouteFor("/embed/book/city-care", new URLSearchParams("kind=clinic"))).toEqual({
      kind: "embedClinic",
      slug: "city-care",
    });
  });

  it("decodes segments and skips undecodable ones", () => {
    expect(publicRouteFor("/pages/caf%C3%A9")).toEqual({ kind: "page", slug: "café" });
    expect(publicRouteFor("/pages/%E0%A4%A")).toBeNull();
  });

  it("ignores other paths and static siblings", () => {
    expect(publicRouteFor("/doctor")).toBeNull();
    expect(publicRouteFor("/doctor/settings")).toBeNull();
    expect(publicRouteFor("/doctor/a/b")).toBeNull();
    expect(publicRouteFor("/clinic/front-desk")).toBeNull();
    expect(publicRouteFor("/book/confirmed")).toBeNull();
    expect(publicRouteFor("/questions/ask")).toBeNull();
    expect(publicRouteFor("/lab-tests/cart")).toBeNull();
    expect(publicRouteFor("/health/write-for-us")).toBeNull();
    expect(publicRouteFor("/search")).toBeNull();
    expect(publicRouteFor("/api/v1/doctors/x")).toBeNull();
  });

  it("lists every static route that sits next to a checked slug", () => {
    const app = path.resolve(__dirname, "../../../../apps/web/src/app");
    // Route groups like (portal) add no URL segment, so look inside them too.
    const routeDirs = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const full = path.join(dir, name);
        if (!statSync(full).isDirectory() || name.startsWith("[") || name.startsWith("_")) return [];
        return name.startsWith("(") ? routeDirs(full) : [name];
      });
    for (const [section, listed] of Object.entries(STATIC_SIBLINGS)) {
      expect([...listed].sort(), section).toEqual(routeDirs(path.join(app, section)).sort());
    }
  });
});

function fakeDb(answer: () => Promise<unknown>) {
  const findFirst = vi.fn((_args: unknown) => answer());
  const db = {
    doctorProfile: { findFirst },
    clinic: { findFirst },
    cmsPage: { findFirst },
    healthQuestion: { findFirst },
    healthArticle: { findFirst },
    labTest: { findFirst },
    systemSetting: { findUnique: vi.fn(async () => null) },
    speciality: { findUnique: vi.fn(async () => null) },
  } as unknown as PrismaClient;
  return { db, findFirst };
}

describe("publicRouteExists", () => {
  it("uses the same visibility rules as the pages", async () => {
    const { db, findFirst } = fakeDb(async () => null);
    await publicRouteExists(db, { kind: "doctor", slug: "x" });
    expect(findFirst.mock.calls[0]![0]).toMatchObject({ where: { slug: "x", verificationStatus: "APPROVED" } });
    await publicRouteExists(db, { kind: "embedClinic", slug: "x" });
    expect(findFirst.mock.calls[1]![0]).toMatchObject({ where: { slug: "x", verificationStatus: "APPROVED", isSandbox: false } });
    await publicRouteExists(db, { kind: "labTest", slug: "x" });
    expect(findFirst.mock.calls[2]![0]).toMatchObject({
      where: { slug: "x", isActive: true, clinic: { isLab: true, isSandbox: false, isDemo: false } },
    });
    await publicRouteExists(db, { kind: "question", slug: "x" });
    expect(findFirst.mock.calls[3]![0]).toMatchObject({ where: { status: "ANSWERED" } });
    await publicRouteExists(db, { kind: "article", slug: "x" });
    expect(findFirst.mock.calls[4]![0]).toMatchObject({ where: { status: "PUBLISHED" } });
    await publicRouteExists(db, { kind: "page", slug: "x" });
    expect(findFirst.mock.calls[5]![0]).toMatchObject({ where: { NOT: { category: { in: ["home", "template"] } } } });
  });

  it("matches the city/speciality page on title-cased names", async () => {
    const { db, findFirst } = fakeDb(async () => ({ id: "d1" }));
    expect(await publicRouteExists(db, { kind: "citySpeciality", city: "new-delhi", speciality: "ent" })).toBe(true);
    expect(findFirst.mock.calls[0]![0]).toMatchObject({
      where: {
        isDemo: false,
        locations: { some: { city: { equals: "New Delhi", mode: "insensitive" } } },
        specialities: { some: { speciality: { OR: [{ slug: "Ent" }, { name: { equals: "Ent", mode: "insensitive" } }] } } },
      },
    });
  });
});

describe("cachedPublicRouteExists", () => {
  beforeEach(() => resetRouteExistsCache());

  it("caches answers in memory without Redis", async () => {
    const { db, findFirst } = fakeDb(async () => ({ id: "d1" }));
    const route = { kind: "doctor", slug: "cached" } as const;
    expect(await cachedPublicRouteExists(db, route, { redis: null })).toBe(true);
    expect(await cachedPublicRouteExists(db, route, { redis: null })).toBe(true);
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it("fails open (null) when the database errors", async () => {
    const { db } = fakeDb(async () => {
      throw new Error("db down");
    });
    expect(await cachedPublicRouteExists(db, { kind: "doctor", slug: "err" }, { redis: null })).toBeNull();
  });

  it("reads and fills Redis with short TTLs", async () => {
    const store = new Map<string, string>();
    const set = vi.fn(async (k: string, v: string) => {
      store.set(k, v);
      return "OK";
    });
    const redis = { get: vi.fn(async (k: string) => store.get(k) ?? null), set };
    const { db, findFirst } = fakeDb(async () => null);
    const route = { kind: "clinic", slug: "nope" } as const;
    expect(await cachedPublicRouteExists(db, route, { redis })).toBe(false);
    expect(set).toHaveBeenCalledWith(publicRouteCacheKey(route), "0", "PX", 10_000);
    expect(await cachedPublicRouteExists(db, route, { redis })).toBe(false);
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it("falls back to memory when Redis fails", async () => {
    const redis = { get: vi.fn(async () => Promise.reject(new Error("redis down"))), set: vi.fn() };
    const { db } = fakeDb(async () => ({ id: "c1" }));
    expect(await cachedPublicRouteExists(db, { kind: "clinic", slug: "yes" }, { redis })).toBe(true);
  });
});
