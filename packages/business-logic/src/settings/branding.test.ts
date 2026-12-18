import { describe, expect, it } from "vitest";
import {
  BRANDING_SETTING_KEYS,
  brandingAssetPublicUrl,
  isBrandingAssetKind,
} from "./branding";

describe("branding helpers", () => {
  it("recognizes asset kinds", () => {
    expect(isBrandingAssetKind("logo")).toBe(true);
    expect(isBrandingAssetKind("logo_dark")).toBe(true);
    expect(isBrandingAssetKind("favicon")).toBe(true);
    expect(isBrandingAssetKind("og_image")).toBe(true);
    expect(isBrandingAssetKind("cover")).toBe(false);
  });

  it("maps kinds to settings keys", () => {
    expect(BRANDING_SETTING_KEYS.logo).toBe("general.logo_url");
    expect(BRANDING_SETTING_KEYS.og_image).toBe("general.og_image_url");
  });

  it("builds cache-busted public URLs from object keys", () => {
    const url = brandingAssetPublicUrl("logo", "branding/logo/abc.png");
    expect(url).toMatch(/^\/api\/v1\/branding\/logo\?v=[a-f0-9]{12}$/);
  });

  it("passes through absolute URLs", () => {
    expect(
      brandingAssetPublicUrl("favicon", "https://cdn.example/icon.png"),
    ).toBe("https://cdn.example/icon.png");
  });

  it("returns null for empty keys", () => {
    expect(brandingAssetPublicUrl("logo", null)).toBeNull();
    expect(brandingAssetPublicUrl("logo", "  ")).toBeNull();
  });
});
