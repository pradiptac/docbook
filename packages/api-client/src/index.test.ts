import { describe, expect, it, vi } from "vitest";
import { ApiClientError, createApiClient } from "./index";

describe("createApiClient", () => {
  it("attaches cookie header from getCookie", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        status: "ok",
        service: "docbook",
        database: "up",
        timestamp: new Date().toISOString(),
      }),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetch: fetchMock as unknown as typeof fetch,
      getCookie: async () => "better-auth.session_token=abc",
    });

    await client.getHealth();
    expect(fetchMock).toHaveBeenCalledOnce();
    const call = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit | undefined,
    ];
    const headers = new Headers(call[1]?.headers);
    expect(headers.get("cookie")).toBe("better-auth.session_token=abc");
    // Native sends only the SecureStore cookie, never the platform jar too.
    expect(call[1]?.credentials).toBe("omit");
  });

  it("keeps browser cookies when no getCookie is supplied", async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true }));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetch: fetchMock as unknown as typeof fetch,
    });
    await client.getHealth();
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(call[1].credentials).toBe("include");
  });

  it("throws ApiClientError on non-ok responses", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json(
        { code: "UNAUTHORIZED", message: "Authentication required." },
        { status: 401 },
      ),
    );
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetch: fetchMock as unknown as typeof fetch,
    });

    await expect(client.getMe()).rejects.toMatchObject({
      name: "ApiClientError",
      status: 401,
      code: "UNAUTHORIZED",
    } satisfies Partial<ApiClientError>);
  });
});
