import { cache } from "react";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { DEFAULT_PLATFORM_NAME, getPlatformBranding } from "@docbook/business-logic";

/** Request-scoped platform branding (Issue 2 helper + logo URLs). */
export const loadPlatformBranding = cache(async () => {
  await connection();
  try {
    return await getPlatformBranding(prisma);
  } catch {
    return {
      platformName: DEFAULT_PLATFORM_NAME,
      tagline: null,
      supportEmail: null,
      supportPhone: null,
      timezone: null,
      defaultLocale: null,
      defaultTheme: null,
      maintenanceMode: false,
      maintenanceBanner: null,
      playStoreUrl: null,
      appStoreUrl: null,
      androidApkUrl: null,
      logoUrl: null,
      logoDarkUrl: null,
      faviconUrl: null,
      ogImageUrl: null,
    };
  }
});
