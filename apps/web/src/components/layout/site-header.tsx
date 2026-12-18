import { Suspense } from "react";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { homePathForRoles } from "@/lib/role-home";
import type { NavArea } from "./nav-config";
import { SiteHeaderBar } from "./site-header-bar";

type SiteHeaderProps = {
  /** @deprecated Header is always 48px; kept for existing call sites. */
  compact?: boolean;
  variant?: "marketing" | "app";
  /** Portal area whose nav groups appear in the mobile menu sheet. */
  area?: NavArea;
};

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
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return (
      <SiteHeaderBar
        user={null}
        homeHref="/patient"
        variant={variant}
        area={area}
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
    />
  );
}
