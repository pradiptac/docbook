import { describe, expect, it } from "vitest";
import { API_CATALOG } from "./api-catalog.generated";
import { buildOpenApiDocument } from "./openapi";

describe("API catalogue", () => {
  it("puts every non-admin v1 route in the OpenAPI document", () => {
    const paths = buildOpenApiDocument().paths as Record<string, Record<string, unknown>>;
    const missing = API_CATALOG.filter(
      (e) =>
        e.path.startsWith("/api/v1/") &&
        !e.path.startsWith("/api/v1/admin") &&
        !["HEAD", "OPTIONS"].includes(e.method) &&
        !paths[e.path]?.[e.method.toLowerCase()],
    );
    expect(missing).toEqual([]);
    expect(Object.keys(paths).some((p) => p.startsWith("/api/v1/admin"))).toBe(false);
  });
});
