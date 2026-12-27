import { createHash } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getObjectStore } from "../storage/object-store";
import { processImageUpload } from "../storage/images";
import {
  bustSettingCache,
  getSystemSetting,
  upsertSystemSetting,
  validateSettingValue,
} from "./service";

/** Product name shown when the admin has not set a platform name. */
export const DEFAULT_PLATFORM_NAME = "DoctorX";

export const BRANDING_ASSET_KINDS = [
  "logo",
  "logo_dark",
  "favicon",
  "og_image",
] as const;

export type BrandingAssetKind = (typeof BRANDING_ASSET_KINDS)[number];

export const BRANDING_SETTING_KEYS = {
  logo: "general.logo_url",
  logo_dark: "general.logo_dark_url",
  favicon: "general.favicon_url",
  og_image: "general.og_image_url",
} as const satisfies Record<BrandingAssetKind, string>;

export const BRANDING_ASSET_SETTING_KEYS = new Set<string>(
  Object.values(BRANDING_SETTING_KEYS),
);

export function isBrandingAssetKind(v: string): v is BrandingAssetKind {
  return (BRANDING_ASSET_KINDS as readonly string[]).includes(v);
}

export type PlatformBranding = {
  platformName: string;
  tagline: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  timezone: string | null;
  defaultLocale: string | null;
  defaultTheme: string | null;
  maintenanceMode: boolean;
  maintenanceBanner: string | null;
  /** Google Play / App Store download links (validated https store URLs). */
  playStoreUrl: string | null;
  appStoreUrl: string | null;
  /**
   * Direct Android APK link (any public https host). The site links to it via
   * /download/android and shows it only while there is no Google Play link.
   */
  androidApkUrl: string | null;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
};

function storeUrl(key: string, value: string | null): string | null {
  const v = value?.trim();
  return v && validateSettingValue(key, v) === null ? v : null;
}

function cacheBust(objectKey: string): string {
  return createHash("sha256").update(objectKey).digest("hex").slice(0, 12);
}

/** Public URL for a stored branding object key. */
export function brandingAssetPublicUrl(
  kind: BrandingAssetKind,
  objectKey: string | null | undefined,
): string | null {
  const key = objectKey?.trim();
  if (!key) return null;
  // Absolute http(s) URLs are passed through (legacy / external).
  if (/^https?:\/\//i.test(key)) return key;
  return `/api/v1/branding/${kind}?v=${cacheBust(key)}`;
}

function parseObjectKey(stored: string | null): string | null {
  const v = stored?.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return null;
  // Stored value may already be a public path — extract nothing useful.
  if (v.startsWith("/api/v1/branding/")) return null;
  return v;
}

export async function getPlatformBranding(
  db: PrismaClient,
): Promise<PlatformBranding> {
  const [
    name,
    tagline,
    supportEmail,
    supportPhone,
    timezone,
    defaultLocale,
    defaultTheme,
    maintenanceMode,
    maintenanceBanner,
    playStore,
    appStore,
    androidApk,
    logo,
    logoDark,
    favicon,
    ogImage,
  ] = await Promise.all([
    getSystemSetting(db, "general.platform_name"),
    getSystemSetting(db, "general.tagline"),
    getSystemSetting(db, "general.support_email"),
    getSystemSetting(db, "general.support_phone"),
    getSystemSetting(db, "general.timezone"),
    getSystemSetting(db, "general.default_locale"),
    getSystemSetting(db, "general.default_theme"),
    getSystemSetting(db, "general.maintenance_mode"),
    getSystemSetting(db, "general.maintenance_banner"),
    getSystemSetting(db, "general.play_store_url"),
    getSystemSetting(db, "general.app_store_url"),
    getSystemSetting(db, "general.android_apk_url"),
    getSystemSetting(db, BRANDING_SETTING_KEYS.logo),
    getSystemSetting(db, BRANDING_SETTING_KEYS.logo_dark),
    getSystemSetting(db, BRANDING_SETTING_KEYS.favicon),
    getSystemSetting(db, BRANDING_SETTING_KEYS.og_image),
  ]);

  return {
    platformName: name.value?.trim() || DEFAULT_PLATFORM_NAME,
    tagline: tagline.value,
    supportEmail: supportEmail.value,
    supportPhone: supportPhone.value,
    timezone: timezone.value,
    defaultLocale: defaultLocale.value,
    defaultTheme: defaultTheme.value,
    maintenanceMode:
      maintenanceMode.value?.trim().toLowerCase() === "true" ||
      maintenanceMode.value?.trim() === "1",
    maintenanceBanner: maintenanceBanner.value,
    playStoreUrl: storeUrl("general.play_store_url", playStore.value),
    appStoreUrl: storeUrl("general.app_store_url", appStore.value),
    androidApkUrl: storeUrl("general.android_apk_url", androidApk.value),
    logoUrl: brandingAssetPublicUrl("logo", logo.value),
    logoDarkUrl: brandingAssetPublicUrl("logo_dark", logoDark.value),
    faviconUrl: brandingAssetPublicUrl("favicon", favicon.value),
    ogImageUrl: brandingAssetPublicUrl("og_image", ogImage.value),
  };
}

const KIND_MAX_EDGE: Record<BrandingAssetKind, number> = {
  logo: 1024,
  logo_dark: 1024,
  favicon: 512,
  og_image: 1600,
};

export async function uploadBrandingAsset(
  db: PrismaClient,
  input: {
    kind: BrandingAssetKind;
    fileName: string;
    body: Buffer;
    actorId: string;
  },
): Promise<{ kind: BrandingAssetKind; url: string; objectKey: string }> {
  const processed = await processImageUpload(input.body, {
    maxEdge: KIND_MAX_EDGE[input.kind],
    forceFormat: input.kind === "favicon" ? "image/png" : undefined,
  });

  const settingKey = BRANDING_SETTING_KEYS[input.kind];
  const previous = await getSystemSetting(db, settingKey);
  const previousKey = parseObjectKey(previous.value);

  const store = getObjectStore();
  const ext =
    processed.contentType === "image/png"
      ? "png"
      : processed.contentType === "image/webp"
        ? "webp"
        : "jpg";
  const stored = await store.put({
    folder: `branding/${input.kind}`,
    fileName: `${input.kind}.${ext}`,
    contentType: processed.contentType,
    body: processed.body,
  });

  await upsertSystemSetting(db, {
    category: "general",
    key: settingKey,
    value: stored.objectKey,
    isSecret: false,
    actorId: input.actorId,
  });

  await db.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "admin.branding_asset_updated",
      entityType: "system_setting",
      entityId: settingKey,
      metadata: {
        kind: input.kind,
        objectKey: stored.objectKey,
        contentType: processed.contentType,
        sizeBytes: stored.sizeBytes,
        previousObjectKey: previousKey,
      },
    },
  });

  if (previousKey && previousKey !== stored.objectKey) {
    await store.delete(previousKey);
  }

  await bustSettingCache(settingKey);

  const url = brandingAssetPublicUrl(input.kind, stored.objectKey)!;
  return { kind: input.kind, url, objectKey: stored.objectKey };
}

export async function removeBrandingAsset(
  db: PrismaClient,
  input: { kind: BrandingAssetKind; actorId: string },
): Promise<void> {
  const settingKey = BRANDING_SETTING_KEYS[input.kind];
  const previous = await getSystemSetting(db, settingKey);
  const previousKey = parseObjectKey(previous.value);

  await upsertSystemSetting(db, {
    category: "general",
    key: settingKey,
    value: null,
    isSecret: false,
    actorId: input.actorId,
  });

  await db.auditLog.create({
    data: {
      actorId: input.actorId,
      action: "admin.branding_asset_removed",
      entityType: "system_setting",
      entityId: settingKey,
      metadata: {
        kind: input.kind,
        previousObjectKey: previousKey,
      },
    },
  });

  if (previousKey) {
    await getObjectStore().delete(previousKey);
  }

  await bustSettingCache(settingKey);
}

export async function readBrandingAsset(
  db: PrismaClient,
  kind: BrandingAssetKind,
): Promise<{ body: Buffer; contentType: string; objectKey: string } | null> {
  const settingKey = BRANDING_SETTING_KEYS[kind];
  const { value } = await getSystemSetting(db, settingKey);
  const objectKey = parseObjectKey(value);
  if (!objectKey) return null;

  try {
    const body = await getObjectStore().get(objectKey);
    const contentType =
      objectKey.endsWith(".png")
        ? "image/png"
        : objectKey.endsWith(".webp")
          ? "image/webp"
          : objectKey.endsWith(".jpg") || objectKey.endsWith(".jpeg")
            ? "image/jpeg"
            : "application/octet-stream";
    return { body, contentType, objectKey };
  } catch {
    throw new AuthorizationError(
      "NOT_FOUND",
      "Branding asset file is missing.",
      404,
    );
  }
}
