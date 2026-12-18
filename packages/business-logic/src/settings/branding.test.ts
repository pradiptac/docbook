import type { PrismaClient } from "@docbook/database";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  BRANDING_SETTING_KEYS,
  brandingAssetPublicUrl,
  getPlatformBranding,
  isBrandingAssetKind,
} from "./branding";
import { bustSettingCache } from "./service";

type StoredRow = {
  value?: string | null;
  secretValue?: string | null;
  isSecret?: boolean;
};

function dbWith(rows: Record<string, StoredRow | undefined>): PrismaClient {
  return {
    systemSetting: {
      findUnique: async ({ where }: { where: { key: string } }) => {
        const row = rows[where.key];
        if (!row) return null;
        return {
          key: where.key,
          value: row.value ?? null,
          secretValue: row.secretValue ?? null,
          isSecret: Boolean(row.isSecret),
        };
      },
    },
  } as unknown as PrismaClient;
}

function throwingDb(): PrismaClient {
  return {
    systemSetting: {
      findUnique: async () => {
        throw new Error("db unreachable");
      },
    },
  } as unknown as PrismaClient;
}

beforeEach(() => {
  bustSettingCache();
});

afterEach(() => {
  bustSettingCache();
});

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

describe("getPlatformBranding", () => {
  it("falls back to Docbook when platform name is blank", async () => {
    const branding = await getPlatformBranding(
      dbWith({
        "general.platform_name": { value: "   " },
        "general.tagline": { value: null },
      }),
    );
    expect(branding.platformName).toBe("Docbook");
    expect(branding.tagline).toBeNull();
  });

  it("trims and returns a configured platform name and tagline", async () => {
    const branding = await getPlatformBranding(
      dbWith({
        "general.platform_name": { value: "  Altis Care  " },
        "general.tagline": { value: "  Care near you  " },
      }),
    );
    expect(branding.platformName).toBe("Altis Care");
    expect(branding.tagline).toBe("Care near you");
  });

  it("propagates database errors for the web fallback wrapper", async () => {
    await expect(getPlatformBranding(throwingDb())).rejects.toThrow(
      "db unreachable",
    );
  });
});
