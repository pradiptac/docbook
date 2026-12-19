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

  it("sends JSON bodies with a JSON content type", async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true }));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetch: fetchMock as unknown as typeof fetch,
      getCookie: () => "c=1",
    });
    await client.cancelVisit("a 1", { reasonCode: "emergency" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost:3000/api/v1/appointments/a%201/cancel");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(JSON.parse(String(init.body))).toEqual({ reasonCode: "emergency" });
  });

  it("leaves multipart uploads to set their own content type", async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: "r1" }, { status: 201 }));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetch: fetchMock as unknown as typeof fetch,
      getCookie: () => "c=1",
    });
    const form = new FormData();
    form.append("title", "Blood test");
    await client.uploadHealthRecord(form);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.body).toBe(form);
    expect(new Headers(init.headers).has("content-type")).toBe(false);
  });

  it("drops empty query values", async () => {
    const fetchMock = vi.fn(async () => Response.json({ doctorProfileId: "d", break: null }));
    const client = createApiClient({
      baseUrl: "http://localhost:3000",
      fetch: fetchMock as unknown as typeof fetch,
    });
    await client.getBreak();
    await client.getBreak("doc 1");
    await client.getHealthRecord("self");
    const urls = fetchMock.mock.calls.map((c) => (c as unknown as [string])[0]);
    expect(urls).toEqual([
      "http://localhost:3000/api/v1/me/break",
      "http://localhost:3000/api/v1/me/break?doctorProfileId=doc+1",
      "http://localhost:3000/api/v1/me/health-records?member=self",
    ]);
  });
});
