"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useT } from "@/components/i18n/locale-provider";

/**
 * Client-safe desk chrome for `"use client"` pages.
 * Do not import server PageShell / SiteHeader here (next/headers).
 */
export function ClientDeskShell({
  children,
  width = "md",
}: {
  children: ReactNode;
  width?: "sm" | "md" | "lg" | "xl";
}) {
  const t = useT();
  const max =
    width === "sm"
      ? "max-w-md"
      : width === "xl"
        ? "max-w-6xl"
        : width === "lg"
          ? "max-w-3xl"
          : "max-w-2xl";

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="uv-chrome-in sticky top-0 z-40 border-b border-border/60 bg-background/75 py-3 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="uv-brand-mark min-h-11 inline-flex items-center">
            <span className="uv-brand-dot" aria-hidden />
            {t("common.brand")}
          </Link>
          <nav className="flex items-center gap-1 text-sm sm:gap-2">
            <LanguageSwitcher compact />
            <Link href="/search" className="uv-nav-link min-h-11 inline-flex items-center px-2">
              {t("nav.findCare")}
            </Link>
            <Link href="/login" className="uv-nav-link min-h-11 inline-flex items-center px-2">
              {t("nav.account")}
            </Link>
          </nav>
        </div>
      </header>
      <main
        className={`uv-page mx-auto flex w-full ${max} flex-1 flex-col gap-5 px-4 py-5 sm:gap-6 sm:px-6 sm:py-10 md:py-12`}
      >
        {children}
      </main>
    </div>
  );
}
