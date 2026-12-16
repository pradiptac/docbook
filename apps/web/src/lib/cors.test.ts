import { describe, expect, it } from "vitest";
import {
  isOriginAllowed,
  parseCorsOrigins,
  resolveTrustedOrigins,
} from "@/lib/cors";

describe("parseCorsOrigins", () => {
  it("splits comma-separated DOCBOOK_CORS_ORIGINS", () => {
    expect(
      parseCorsOrigins({
        DOCBOOK_CORS_ORIGINS:
          " https://his.example.com ,https://app.partner.in ",
      }),
    ).toEqual(["https://his.example.com", "https://app.partner.in"]);
  });

  it("falls back to DOCBOOK_TRUSTED_ORIGINS", () => {
    expect(
      parseCorsOrigins({
        DOCBOOK_TRUSTED_ORIGINS: "https://partner.test",
      }),
    ).toEqual(["https://partner.test"]);
  });
});

describe("resolveTrustedOrigins / isOriginAllowed", () => {
  it("includes app defaults and partner origins", () => {
    const env = {
      BETTER_AUTH_URL: "https://api.docbook.test",
      DOCBOOK_CORS_ORIGINS: "https://his.example.com",
    };
    const origins = resolveTrustedOrigins(env);
    expect(origins).toContain("https://api.docbook.test");
    expect(origins).toContain("https://his.example.com");
    expect(origins).toContain("docbook://");
    expect(isOriginAllowed("https://his.example.com", env)).toBe(true);
    expect(isOriginAllowed("https://evil.example", env)).toBe(false);
  });
});
