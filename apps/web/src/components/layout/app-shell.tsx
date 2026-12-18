import { Suspense, type ReactNode } from "react";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import type { NavArea } from "./nav-config";
import { PortalTabBar } from "./portal-tab-bar";
import { SideNav } from "./side-nav";
import { SiteHeader } from "./site-header";

const WIDTH = {
  md: "max-w-3xl",
  lg: "max-w-5xl",
  xl: "max-w-6xl",
} as const;

/**
 * Portal chrome for /doctor, /clinic and /admin: 48px session-aware header,
 * 260px sticky side nav on desktop, nav groups in the header sheet on mobile.
 * Doctor/clinic also get a 64px bottom tab bar under md.
 */
export function AppShell({
  area,
  children,
  width = "lg",
}: {
  area: NavArea;
  children: ReactNode;
  width?: keyof typeof WIDTH;
}) {
  const portalTabs = area === "doctor" || area === "clinic";

  return (
    <div
      className={`flex min-h-full flex-1 flex-col ${
        portalTabs
          ? "pb-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] md:pb-0"
          : ""
      }`}
    >
      <SiteHeader variant="app" area={area} />
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <aside className="sticky top-[var(--header-h)] hidden h-[calc(100dvh-var(--header-h))] w-[var(--sidebar-w)] shrink-0 overflow-y-auto border-r border-sidebar-border bg-sidebar px-3 py-5 md:block">
          {/* Clinic fallback is the staff-safe subset so owner-only links never flash for staff. */}
          <Suspense
            fallback={<SideNav area={area} clinicStaff={area === "clinic"} />}
          >
            <SideNavForUser area={area} />
          </Suspense>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 md:px-8 md:py-8">
          <div
            className={`uv-page mx-auto flex w-full ${WIDTH[width]} flex-col gap-5 sm:gap-6`}
          >
            {children}
          </div>
        </main>
      </div>
      {portalTabs ? (
        <Suspense fallback={null}>
          <PortalTabBar area={area} />
        </Suspense>
      ) : null}
    </div>
  );
}

async function SideNavForUser({ area }: { area: NavArea }) {
  const ctx = await getCurrentUserContext();
  return (
    <SideNav
      area={area}
      clinicStaff={ctx ? isClinicStaffOnly(ctx.roles) : area === "clinic"}
    />
  );
}
