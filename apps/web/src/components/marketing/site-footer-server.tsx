import { prisma } from "@docbook/database";
import { getTourismConfig } from "@docbook/business-logic";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { SiteFooter } from "./site-footer";

/** Server wrapper that injects platform branding into the client footer. */
export async function SiteFooterServer() {
  const branding = await loadPlatformBranding();
  // The travel partner page exists only while medical tourism is on.
  const tourism = (await getTourismConfig(prisma).catch(() => null))?.enabled ?? false;
  return (
    <SiteFooter
      travelPartners={tourism}
      platformName={branding.platformName}
      tagline={branding.tagline}
      logoUrl={branding.logoUrl}
      logoDarkUrl={branding.logoDarkUrl}
      playStoreUrl={branding.playStoreUrl}
      appStoreUrl={branding.appStoreUrl}
      androidApkUrl={branding.androidApkUrl}
    />
  );
}
