import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: vi.fn() } } }));

const { machineScopeForRoute } = await import("@/lib/api-auth");

describe("partner API route allowlist", () => {
  it("maps partner routes to scopes", () => {
    expect(machineScopeForRoute("GET /api/v1/clinics/me/appointments")).toBe("appointments:read");
    expect(machineScopeForRoute("POST /api/v1/appointments/abc/cancel")).toBe("appointments:write");
    expect(machineScopeForRoute("POST /api/v1/appointments/walk-ins")).toBe("queue:write");
  });

  it("denies admin, settings, billing and personal routes by default", () => {
    for (const r of [
      "POST /api/v1/admin/users/u1/roles",
      "PUT /api/v1/admin/settings/payments",
      "POST /api/v1/payments/p1/refund",
      "GET /api/v1/appointments/me",
      "POST /api/v1/clinics/me/associations/invite",
      "POST /api/v1/payments/subscriptions/checkout",
      "GET /api/v1/prescriptions",
      "DELETE /api/v1/appointments/abc",
      // Looked up as the person, so a key would only see its creator's own records.
      "GET /api/v1/appointments/abc",
      "GET /api/v1/payments/p1",
      "GET /api/v1/invoices",
      "GET /api/v1/invoices/x/pdf",
    ]) {
      expect(machineScopeForRoute(r)).toBeNull();
    }
    expect(machineScopeForRoute(null)).toBeNull();
  });
});
