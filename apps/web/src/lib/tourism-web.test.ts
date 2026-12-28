import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Every medical tourism route while the switch is off, and every admin route
 * for a coordinator and a travel partner. Files are read from disk, so new routes are covered. No
 * database: anything read beyond the switch or the roles fails the test.
 */

const state = vi.hoisted(() => ({
  on: false,
  roles: ["PATIENT", "TOURISM_COORDINATOR"] as string[],
  signedIn: true,
  impersonated: false,
  touched: [] as string[],
  consents: false,
  reached: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => undefined }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false, set: () => undefined, delete: () => undefined }),
}));
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () => (state.signedIn ? { user: { id: "u1", email: "u1@example.com" }, session: { id: "s1", userId: "u1", ...(state.impersonated ? { impersonatedBy: "admin" } : {}) } } : null),
    },
  },
}));
vi.mock("@docbook/database", async (original) => {
  const user = () => ({
    id: "u1",
    name: "U",
    email: "u1@example.com",
    emailVerified: true,
    bannedAt: null,
    disabledAt: null,
    deletedAt: null,
    roles: state.roles.map((role) => ({ role })),
    clinicMemberships: [],
    doctorAssistantOf: [],
  });
  const allowed = (): Record<string, () => unknown> => ({
    "systemSetting.findUnique": () => ({ value: String(state.on) }),
    "user.findUnique": user,
    "user.findUniqueOrThrow": user,
    "userRole.findMany": () => user().roles,
    // Only the routes in SWITCH_FREE reach these while the switch is off.
    ...(state.consents
      ? {
          "tourismConsentGrant.findMany": () => { state.reached.push("list"); return []; },
          "tourismConsentGrant.findFirst": () => { state.reached.push("find"); return null; },
        }
      : {}),
  });
  const model = (name: string) =>
    new Proxy({}, {
      get: (_t, op: string) => async () => {
        const key = `${name}.${op}`;
        const answer = allowed()[key];
        if (answer) return answer();
        state.touched.push(key);
        throw new Error(`unexpected database call ${key}`);
      },
    });
  const prisma = new Proxy({}, { get: (_t, name: string) => (name.startsWith("$") ? async () => { state.touched.push(name); throw new Error(name); } : model(name)) });
  return { ...(await original<object>()), prisma };
});

const API = path.resolve(__dirname, "../app/api/v1");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

function routeFiles(dir: string): string[] {
  return readdirSync(path.join(API, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => path.basename(f) === "route.ts")
    .map((f) => path.join(dir, f));
}

async function answers(file: string, methods: readonly string[] = METHODS): Promise<{ name: string; status: number; body: string }[]> {
  const mod = (await import(path.join(API, file))) as Record<string, (req: Request, ctx: unknown) => Promise<Response>>;
  const out = [];
  for (const method of methods) {
    const handler = mod[method];
    if (!handler) continue;
    const request = new Request("http://localhost/api", method === "GET" ? {} : { method, body: "{}", headers: { "content-type": "application/json" } });
    // Any dynamic segment gets a value.
    const params = Promise.resolve(new Proxy({} as Record<string, string>, { get: (_t, k) => (k === "then" ? undefined : "x") }));
    const res = await handler(request, { params });
    out.push({ name: `${method} ${file}`, status: res.status, body: await res.text() });
  }
  return out;
}

beforeEach(() => {
  state.on = false;
  state.signedIn = true;
  state.impersonated = false;
  state.roles = ["PATIENT", "TOURISM_COORDINATOR"];
  state.touched = [];
  state.consents = false;
  state.reached = [];
});

describe("medical tourism routes", () => {
  /**
   * The only routes that answer while the switch is off, so that a patient can
   * always see and stop their own sharing. Add nothing here that shares, opens
   * or shows anything else.
   */
  const SWITCH_FREE: Record<string, string[]> = {
    "tourism/my-consents/route.ts": ["GET"],
    "tourism/my-consents/[id]/route.ts": ["DELETE"],
  };
  const all = routeFiles("tourism");
  const files = all.filter((f) => !(f in SWITCH_FREE));

  it("answers the same not-found everywhere while the switch is off", async () => {
    expect(files.length).toBeGreaterThanOrEqual(56);
    for (const roles of [["PATIENT"], ["TOURISM_COORDINATOR"], ["TOURISM_PARTNER"], ["SUPER_ADMIN"], null]) {
      state.signedIn = roles !== null;
      state.roles = roles ?? [];
      for (const file of files) {
        const all = await answers(file);
        expect(all.length, file).toBeGreaterThan(0);
        for (const a of all) {
          expect([a.name, a.status, JSON.parse(a.body)]).toEqual([a.name, 404, { code: "NOT_FOUND", message: "Not found." }]);
        }
      }
    }
    expect(state.touched).toEqual([]);
  }, 120_000);

  it("lets a signed-in person list and stop their own sharing while the switch is off, and no more", async () => {
    expect(all.length - files.length).toBe(Object.keys(SWITCH_FREE).length);
    for (const [file, methods] of Object.entries(SWITCH_FREE)) {
      const source = readFileSync(path.join(API, file), "utf8");
      expect([...source.matchAll(/export async function (\w+)/g)].map((m) => m[1]), file).toEqual(methods);
      expect(source.match(/\bmeRoute\(/g)?.length, file).toBe(1);
    }
    state.consents = true;
    const ask = async () => (await Promise.all(Object.keys(SWITCH_FREE).map((f) => answers(f)))).flat().map((a) => [a.status, JSON.parse(a.body).code ?? JSON.parse(a.body)]);
    expect(await ask()).toEqual([[200, { consents: [] }], [404, "NOT_FOUND"]]);
    expect(state.reached.sort()).toEqual(["find", "list"]);
    expect(state.touched).toEqual([]);
    state.signedIn = false;
    expect(await ask()).toEqual([[401, "UNAUTHORIZED"], [401, "UNAUTHORIZED"]]);
  });

  it("refuses an admin signed in as the person wherever something is decided for them", async () => {
    // The answer about the switch is kept for a while: start afresh.
    vi.resetModules();
    state.on = true;
    state.impersonated = true;
    state.roles = ["PATIENT"];
    const decide = [
      "tourism/cases/route.ts",
      "tourism/cases/[id]/route.ts",
      "tourism/cases/[id]/status/route.ts",
      "tourism/cases/[id]/members/route.ts",
      "tourism/cases/[id]/members/[memberId]/route.ts",
      "tourism/cases/[id]/invite-links/route.ts",
      "tourism/cases/[id]/invite-links/[linkId]/route.ts",
      "tourism/cases/[id]/fee/route.ts",
      "tourism/invitations/[id]/route.ts",
      "tourism/invite-links/accept/route.ts",
      "privacy/export/route.ts",
      "privacy/erasure/route.ts",
      "privacy/requests/[id]/download/route.ts",
    ];
    for (const file of decide) {
      const all = (await answers(file, file.includes("download") ? METHODS : ["POST", "PUT", "PATCH", "DELETE"])).map((a) => [a.name, a.status, JSON.parse(a.body).code]);
      expect(all.length, file).toBeGreaterThan(0);
      for (const a of all) expect(a).toEqual([a[0], 403, "FORBIDDEN"]);
    }
    state.roles = ["SUPER_ADMIN"];
    expect((await answers("admin/privacy-requests/[id]/route.ts")).map((a) => a.status)).toEqual([403]);
    expect(state.touched).toEqual([]);
    vi.resetModules();
  }, 60_000);

  it("goes through tourismRoute in every handler", () => {
    for (const file of files) {
      const source = readFileSync(path.join(API, file), "utf8");
      const handlers = source.match(/export async function (GET|POST|PUT|PATCH|DELETE)\b/g)?.length ?? 0;
      expect(source.match(/\btourismRoute\(/g)?.length, file).toBe(handlers);
    }
  });
});

describe("medical tourism pages", () => {
  const APP = path.resolve(__dirname, "../app");
  it("check the switch before anything else", () => {
    const pages = ["patient/medical-tourism", "coordinator/tourism", "doctor/(portal)/shared-records", "doctor/(portal)/travel-requests", "clinic/(portal)/travel-requests", "partner/tourism", "admin/travel-partners"].flatMap((dir) =>
      readdirSync(path.join(APP, dir), { recursive: true, encoding: "utf8" })
        .filter((f) => path.basename(f) === "page.tsx")
        .map((f) => path.join(APP, dir, f)),
    );
    expect(pages.length).toBeGreaterThanOrEqual(14);
    for (const page of pages) expect(readFileSync(page, "utf8"), page).toMatch(/await requireTourismUser\(/);
  });
});

describe("tourism roles", () => {
  it.each(["TOURISM_COORDINATOR", "TOURISM_PARTNER"])("%s is refused by every admin route", async (role) => {
    state.roles = ["PATIENT", role];
    const files = routeFiles("admin");
    expect(files.length).toBeGreaterThan(80);
    const open: string[] = [];
    for (const file of files) {
      for (const a of await answers(file)) if (a.status !== 403) open.push(`${a.name} ${a.status}`);
    }
    expect(open).toEqual([]);
    expect(state.touched).toEqual([]);
    // The same request from an admin gets further than the role check.
    state.roles = ["SUPER_ADMIN"];
    await answers("admin/users/route.ts").catch(() => undefined);
    expect(state.touched).toContain("user.findMany");
  }, 120_000);
});
