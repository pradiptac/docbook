import { Suspense, type ReactNode } from "react";
import { BrandMark } from "@/components/branding/brand-mark";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { AppHeader } from "./app-header";
import { MobileTabBar } from "./mobile-tab-bar";
import { SiteHeader } from "./site-header";

export function PageShell({
  children,
  showHeader = true,
  width = "md",
  chrome = "desk",
  title,
  backHref,
}: {
  children: ReactNode;
  showHeader?: boolean;
  width?: "sm" | "md" | "lg" | "xl";
  /** app = patient mobile tab shell; marketing/auth/desk = no patient tabs */
  chrome?: "app" | "marketing" | "auth" | "desk";
  title?: string;
  backHref?: string;
}) {
  const max =
    width === "sm"
      ? "max-w-md"
      : width === "xl"
        ? "max-w-6xl"
        : width === "lg"
          ? "max-w-3xl"
          : "max-w-2xl";

  const useAppChrome = chrome === "app";
  const useMarketing = chrome === "marketing";
  const useAuth = chrome === "auth";

  return (
    <div
      className={`flex min-h-full flex-1 flex-col ${
        useAppChrome ? "db-app-wash uv-app-shell pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0" : ""
      }`}
    >
      {showHeader && useAppChrome ? (
        <>
          <AppHeader title={title} backHref={backHref} />
          <div className="hidden md:block">
            <SiteHeader compact variant="app" />
          </div>
        </>
      ) : null}
      {showHeader && (useMarketing || chrome === "desk") ? (
        <SiteHeader compact={chrome === "desk"} />
      ) : null}
      {showHeader && useAuth ? (
        <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 px-5 py-3 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <LinkBrand />
            <LanguageSwitcher compact />
          </div>
        </header>
      ) : null}

      <main
        className={`uv-page mx-auto flex w-full ${max} flex-1 flex-col gap-5 px-4 py-5 sm:gap-6 sm:px-6 sm:py-10 md:py-12`}
      >
        {children}
      </main>

      {useAppChrome ? (
        <Suspense fallback={null}>
          <MobileTabBar />
        </Suspense>
      ) : null}
    </div>
  );
}

async function LinkBrand() {
  const branding = await loadPlatformBranding();
  return (
    <BrandMark
      href="/"
      name={branding.platformName}
      logoUrl={branding.logoUrl}
      logoDarkUrl={branding.logoDarkUrl}
      className="text-lg"
    />
  );
}
