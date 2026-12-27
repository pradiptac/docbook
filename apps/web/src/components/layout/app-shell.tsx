import { Suspense, type ReactNode } from "react";
import { getCurrentUserContext, isClinicStaffOnly, isDoctorAssistantOnly } from "@/lib/session";
import { loadNavFeatures } from "@/lib/nav-features";
import type { NavArea } from "./nav-config";
import { MobileTabBar } from "./mobile-tab-bar";
import { PortalTabBar } from "./portal-tab-bar";
import { SideNav } from "./side-nav";
import { SiteHeader } from "./site-header";
import { SoftwareNotice } from "./software-notice";
import { DoctorBreakSlot } from "../visits/doctor-break-slot";
import { SimpleModeSync } from "./simple-mode-sync";
import { ColorThemeSync } from "../theme/color-theme-sync";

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
  const patientTabs = area === "patient";

  return (
    <div
      className={`db-app-wash flex min-h-full flex-1 flex-col ${
        portalTabs
          ? "pb-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] md:pb-0"
          : patientTabs
            ? "uv-app-shell pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0"
            : ""
      }`}
    >
      <SiteHeader variant="app" area={area} />
      <ColorThemeSync />
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <aside className="sticky top-[var(--header-h)] hidden h-[calc(100dvh-var(--header-h))] w-[var(--sidebar-w)] shrink-0 py-4 pl-4 md:block">
          <div className="h-full overflow-y-auto rounded-[24px] border border-card-line bg-sidebar px-2.5 py-3 shadow-card">
            {/* Clinic fallback is the staff-safe subset so owner-only links never flash for staff. */}
            <Suspense
              fallback={<SideNav area={area} clinicStaff={area === "clinic"} />}
            >
              <SideNavForUser area={area} />
            </Suspense>
          </div>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col px-4 py-6 sm:px-6 md:px-8 md:py-8">
          <div
            className={`uv-page mx-auto flex w-full ${WIDTH[width]} flex-col gap-5 sm:gap-6`}
          >
            {area === "doctor" ? (
              <Suspense fallback={null}>
                <DoctorBreakSlot />
              </Suspense>
            ) : null}
            {children}
          </div>
          {area === "admin" ? (
            <div className="mt-auto shrink-0 pt-8">
              <footer className="border-t border-border pt-4">
                <div className={`mx-auto w-full ${WIDTH[width]}`}>
                  <SoftwareNotice tone="app" />
                </div>
              </footer>
            </div>
          ) : null}
        </main>
      </div>
      {portalTabs ? (
        <Suspense fallback={null}>
          <PortalTabBarForUser area={area} />
        </Suspense>
      ) : null}
      {patientTabs ? (
        <Suspense fallback={null}>
          <MobileTabBar />
        </Suspense>
      ) : null}
      {patientTabs ? (
        <Suspense fallback={null}>
          <SimpleModeSyncForUser />
        </Suspense>
      ) : null}
    </div>
  );
}

async function PortalTabBarForUser({ area }: { area: "doctor" | "clinic" }) {
  const ctx = await getCurrentUserContext();
  return <PortalTabBar area={area} assistant={Boolean(ctx && area === "doctor" && isDoctorAssistantOnly(ctx.roles))} />;
}

async function SimpleModeSyncForUser() {
  const ctx = await getCurrentUserContext();
  if (!ctx) return null;
  const features = await loadNavFeatures("patient", ctx.me.user.id);
  return <SimpleModeSync on={features.includes("simple")} />;
}

async function SideNavForUser({ area }: { area: NavArea }) {
  const ctx = await getCurrentUserContext();
  const features = area === "admin" ? [] : await loadNavFeatures(area, ctx?.me.user.id ?? null);
  return (
    <SideNav
      area={area}
      clinicStaff={ctx ? isClinicStaffOnly(ctx.roles) : area === "clinic"}
      assistant={ctx ? isDoctorAssistantOnly(ctx.roles) : false}
      features={features}
    />
  );
}
