import { Suspense } from "react";
import { connection } from "next/server";
import { getCurrentUserContext, isClinicStaffOnly, isDoctorAssistantOnly } from "@/lib/session";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { prisma } from "@docbook/database";
import { getSiteOptions } from "@docbook/business-logic";
import { homePathForRoles } from "@/lib/role-home";
import { loadNavFeatures } from "@/lib/nav-features";
import type { NavArea } from "./nav-config";
import { SiteHeaderBar, type HeaderBranding } from "./site-header-bar";

type SiteHeaderProps = {
  /** @deprecated Header is always 48px; kept for existing call sites. */
  compact?: boolean;
  variant?: "marketing" | "app";
  /** Portal area whose nav groups appear in the mobile menu sheet. */
  area?: NavArea;
};

function toHeaderBranding(
  branding: Awaited<ReturnType<typeof loadPlatformBranding>>,
): HeaderBranding {
  return {
    platformName: branding.platformName,
    logoUrl: branding.logoUrl,
    logoDarkUrl: branding.logoDarkUrl,
    playStoreUrl: branding.playStoreUrl,
    appStoreUrl: branding.appStoreUrl,
    androidApkUrl: branding.androidApkUrl,
  };
}

export function SiteHeader({ variant = "marketing", area }: SiteHeaderProps) {
  return (
    <Suspense
      fallback={
        <SiteHeaderBar
          user={undefined}
          homeHref="/patient"
          variant={variant}
          area={area}
          clinicStaff={area === "clinic"}
        />
      }
    >
      <SiteHeaderWithSession variant={variant} area={area} />
    </Suspense>
  );
}

async function SiteHeaderWithSession({
  variant,
  area,
}: Omit<SiteHeaderProps, "compact">) {
  await connection();
  const [ctx, branding, site] = await Promise.all([
    getCurrentUserContext(),
    loadPlatformBranding(),
    getSiteOptions(prisma).catch(() => ({ headerIcons: true })),
  ]);
  const features = area && area !== "admin" ? await loadNavFeatures(area, ctx?.me.user.id ?? null) : [];
  const headerBranding = { ...toHeaderBranding(branding), menuIcons: site.headerIcons };
  if (!ctx) {
    return (
      <SiteHeaderBar
        user={null}
        homeHref="/patient"
        variant={variant}
        area={area}
        branding={headerBranding}
      />
    );
  }
  return (
    <SiteHeaderBar
      user={{
        name: ctx.me.user.name,
        email: ctx.me.user.email,
        image: ctx.me.user.image,
      }}
      homeHref={homePathForRoles(ctx.roles)}
      variant={variant}
      area={area}
      clinicStaff={isClinicStaffOnly(ctx.roles)}
      assistant={isDoctorAssistantOnly(ctx.roles)}
      navFeatures={features}
      branding={headerBranding}
    />
  );
}
