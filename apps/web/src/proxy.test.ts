import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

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
