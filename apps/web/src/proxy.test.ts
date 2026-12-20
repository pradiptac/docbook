import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const exists = vi.hoisted(() => ({ fn: vi.fn<(...args: unknown[]) => Promise<boolean | null>>() }));

vi.mock("@docbook/business-logic/route-exists", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@docbook/business-logic/route-exists")>();
  return { ...actual, cachedPublicRouteExists: (...args: unknown[]) => exists.fn(...args) };
});
vi.mock("@docbook/business-logic/public-slug", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@docbook/business-logic/public-slug")>();
  return { ...actual, resolveSlugRedirect: async () => null };
});
vi.mock("@docbook/business-logic/embed-domains", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@docbook/business-logic/embed-domains")>();
  return { ...actual, getEmbedDomains: async () => [] };
});

const { proxy } = await import("./proxy");

function req(
  path: string,
  init: { method?: string; headers?: Record<string, string> } = {},
) {
  return new NextRequest(new URL(path, "https://app.example.test"), {
    method: init.method ?? "GET",
    headers: { host: "app.example.test", ...init.headers },
  });
}

describe("proxy cross-site write guard", () => {
  it("blocks a cookie-authenticated write from a foreign origin", async () => {
    const res = await proxy(
      req("/api/v1/me/locale", {
        method: "PATCH",
        headers: { origin: "https://evil.example", cookie: "s=1" },
      }),
    );
    expect(res.status).toBe(403);
  });

  it("allows same-origin writes", async () => {
    const res = await proxy(
      req("/api/v1/me/locale", {
        method: "PATCH",
        headers: { origin: "https://app.example.test", cookie: "s=1" },
      }),
    );
    expect(res.status).not.toBe(403);
  });

  it("allows writes without cookies or with a bearer token", async () => {
    const noCookie = await proxy(
      req("/api/v1/me/locale", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(noCookie.status).not.toBe(403);
    const bearer = await proxy(
      req("/api/v1/me/locale", {
        method: "POST",
        headers: {
          origin: "https://evil.example",
          cookie: "s=1",
          authorization: "Bearer x",
        },
      }),
    );
    expect(bearer.status).not.toBe(403);
  });

  it("does not block reads", async () => {
    const res = await proxy(
      req("/api/v1/specialities", {
        headers: { origin: "https://evil.example", cookie: "s=1" },
      }),
    );
    expect(res.status).not.toBe(403);
    expect(res.headers.get("X-RateLimit-Limit")).toBe("120");
  });
});

describe("proxy public 404s (audit M2)", () => {
  beforeEach(() => exists.fn.mockReset());

  const rewriteOf = (res: Response) => res.headers.get("x-middleware-rewrite");

  it.each([
    ["/doctor/no-such-doctor", "doctor"],
    ["/clinic/no-such-clinic", "clinic"],
    ["/book/no-such-doctor", "book"],
    ["/pages/no-such-page", "page"],
    ["/questions/no-such-question", "question"],
    ["/health/no-such-article", "article"],
    ["/lab-tests/no-such-test", "labTest"],
    ["/doctors/nowhere/cardiology", "citySpeciality"],
    ["/india/nowhere/nowhere", "cityHub"],
    ["/lobby/no-clinic/no-branch", "lobby"],
    ["/embed/book/no-such-doctor", "embedDoctor"],
    ["/embed/book/no-such-clinic?kind=clinic", "embedClinic"],
  ])("rewrites %s to the 404 page when it does not exist", async (path, kind) => {
    exists.fn.mockResolvedValue(false);
    const res = await proxy(req(path));
    expect(exists.fn).toHaveBeenCalledTimes(1);
    expect((exists.fn.mock.calls[0]![1] as { kind: string }).kind).toBe(kind);
    expect(rewriteOf(res)).toContain("/_docbook/not-found");
  });

  it("lets existing pages render", async () => {
    exists.fn.mockResolvedValue(true);
    const res = await proxy(req("/doctor/phase10-doctor"));
    expect(rewriteOf(res)).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("fails open when the lookup fails", async () => {
    exists.fn.mockResolvedValue(null);
    expect(rewriteOf(await proxy(req("/health/anything")))).toBeNull();
  });

  it("skips static portal routes next to a slug", async () => {
    exists.fn.mockResolvedValue(false);
    for (const path of ["/doctor/settings", "/clinic/lab-tests", "/book/confirmed", "/questions/ask", "/lab-tests/cart", "/health/write-for-us"]) {
      expect(rewriteOf(await proxy(req(path)))).toBeNull();
    }
    expect(exists.fn).not.toHaveBeenCalled();
  });

  it("only checks GET and HEAD", async () => {
    exists.fn.mockResolvedValue(false);
    const res = await proxy(req("/doctor/no-such-doctor", { method: "POST" }));
    expect(rewriteOf(res)).toBeNull();
  });

  it("keeps the frame policy on a missing widget", async () => {
    exists.fn.mockResolvedValue(false);
    const res = await proxy(req("/embed/book/nobody"));
    expect(rewriteOf(res)).toContain("/_docbook/not-found");
    expect(res.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'self'");
  });
});
