import { describe, expect, it } from "vitest";
import { buildOpenApiDocument } from "./openapi";

describe("buildOpenApiDocument", () => {
  it("produces OpenAPI 3.1 with Zod-backed components and core paths", () => {
    const doc = buildOpenApiDocument({ serverUrl: "http://localhost:3000" });
    expect(doc.openapi).toBe("3.1.0");
    expect(doc.info).toMatchObject({ title: "Docbook API", version: "1.4.0" });
    const schemas = (doc.components as { schemas: Record<string, unknown> })
      .schemas;
    expect(schemas.CreateHold).toBeTruthy();
    expect(schemas.CreateReview).toBeTruthy();
    expect(schemas.LinkAbha).toBeTruthy();
    expect(schemas.HealthResponse).toBeTruthy();
    expect(schemas.MeResponse).toBeTruthy();
    expect(schemas.ApiKeyCreated).toBeTruthy();
    expect(schemas.WebhookEndpointCreated).toBeTruthy();
    expect(schemas.PartnerEventPayload).toBeTruthy();
    expect(schemas.ErrorEnvelope).toBeTruthy();
    const paths = doc.paths as Record<string, unknown>;
    expect(paths["/api/v1/appointments/holds"]).toBeTruthy();
    expect(paths["/api/v1/reviews"]).toBeTruthy();
    expect(paths["/api/v1/openapi"]).toBeTruthy();
    expect(paths["/api/v1/clinics/me/api-keys"]).toBeTruthy();
    expect(paths["/api/v1/clinics/me/webhooks"]).toBeTruthy();
    expect(paths["/api/v1/me"]).toBeTruthy();
    expect(paths["/api/v1/specialities"]).toBeTruthy();
    expect(paths["/api/v1/public/lobby/{clinicSlug}/{branchSlug}"]).toBeTruthy();
    expect(paths["/api/v1/payments/razorpay/webhook"]).toBeTruthy();
    expect(paths["/api/v1/waitlist"]).toBeTruthy();
    expect(paths["/api/v1/oauth/token"]).toBeTruthy();
    expect(paths["/api/v1/abdm/callbacks/{kind}"]).toBeTruthy();
    expect(paths["/api/v1/invoices/{id}/einvoice"]).toBeTruthy();
    expect(paths["/api/v1/sandbox/webhook-catcher"]).toBeTruthy();
    expect(Object.keys(paths).length).toBeGreaterThanOrEqual(50);
    const schemes = (
      doc.components as {
        securitySchemes: Record<string, unknown>;
      }
    ).securitySchemes;
    expect(schemes.bearerAuth).toBeTruthy();
    expect(schemes.sessionCookie).toBeTruthy();
    expect(schemes.oauth2ClientCredentials).toBeTruthy();
  });
});
