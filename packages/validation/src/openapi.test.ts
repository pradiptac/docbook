import { describe, expect, it } from "vitest";
import { buildOpenApiDocument } from "./openapi";

describe("buildOpenApiDocument", () => {
  it("produces OpenAPI 3.1 with Zod-backed components and core paths", () => {
    const doc = buildOpenApiDocument({ serverUrl: "http://localhost:3000" });
    expect(doc.openapi).toBe("3.1.0");
    expect(doc.info).toMatchObject({ title: "Docbook API" });
    const schemas = (doc.components as { schemas: Record<string, unknown> })
      .schemas;
    expect(schemas.CreateHold).toBeTruthy();
    expect(schemas.CreateReview).toBeTruthy();
    expect(schemas.LinkAbha).toBeTruthy();
    const paths = doc.paths as Record<string, unknown>;
    expect(paths["/api/v1/appointments/holds"]).toBeTruthy();
    expect(paths["/api/v1/reviews"]).toBeTruthy();
    expect(paths["/api/v1/openapi"]).toBeTruthy();
    expect(paths["/api/v1/clinics/me/api-keys"]).toBeTruthy();
    expect(paths["/api/v1/clinics/me/webhooks"]).toBeTruthy();
    const schemes = (
      doc.components as {
        securitySchemes: Record<string, unknown>;
      }
    ).securitySchemes;
    expect(schemes.bearerAuth).toBeTruthy();
    expect(schemes.sessionCookie).toBeTruthy();
  });
});
