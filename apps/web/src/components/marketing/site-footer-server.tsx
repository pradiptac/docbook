import { loadPlatformBranding } from "@/lib/platform-branding";
import { SiteFooter } from "./site-footer";

/** Server wrapper that injects platform branding into the client footer. */
export async function SiteFooterServer() {
  const branding = await loadPlatformBranding();
  return (
    <SiteFooter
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
