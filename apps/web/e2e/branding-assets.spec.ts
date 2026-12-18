import { expect, test } from "@playwright/test";

test.describe("branding assets API", () => {
  test("public branding endpoint 404s when unset", async ({ request }) => {
    const res = await request.get("/api/v1/branding/logo");
    // Unset in fresh envs → 404; if a prior run uploaded, accept 200 image.
    expect([200, 404]).toContain(res.status());
    if (res.status() === 200) {
      const type = res.headers()["content-type"] ?? "";
      expect(type.startsWith("image/")).toBeTruthy();
    }
  });

  test("anonymous POST to admin branding assets is forbidden", async ({
    request,
  }) => {
    const form = new FormData();
    form.set("kind", "logo");
    form.set(
      "file",
      new Blob(
        [
          Uint8Array.from(
            atob(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
            ),
            (c) => c.charCodeAt(0),
          ),
        ],
        { type: "image/png" },
      ),
      "pixel.png",
    );
    const res = await request.post("/api/v1/admin/branding/assets", {
      multipart: {
        kind: "logo",
        file: {
          name: "pixel.png",
          mimeType: "image/png",
          buffer: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
            "base64",
          ),
        },
      },
    });
    expect([401, 403]).toContain(res.status());
  });

  test("unknown branding kind is 404", async ({ request }) => {
    const res = await request.get("/api/v1/branding/not-a-kind");
    expect(res.status()).toBe(404);
  });
});
