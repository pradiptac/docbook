"use client";

import Link from "next/link";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useT } from "@/components/i18n/locale-provider";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";

export function SiteHeader({
  compact = false,
  variant = "marketing",
}: {
  compact?: boolean;
  variant?: "marketing" | "app";
}) {
  const t = useT();

  return (
    <header
      className={`uv-chrome-in sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-md ${
        compact ? "py-3" : "py-4"
      }`}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href={variant === "app" ? "/patient" : "/"}
          className="uv-brand-mark"
        >
          <span className="uv-brand-dot" aria-hidden />
          {t("common.brand")}
        </Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <LanguageSwitcher compact />
          <ThemeSwitcher />
          <Link
            href={variant === "marketing" ? "/#search" : "/search"}
            className="uv-nav-link"
          >
            {t("nav.findCare")}
          </Link>
          {variant === "app" ? (
            <>
              <Link
                href="/patient/appointments"
                className="uv-nav-link hidden sm:inline"
              >
                {t("nav.visits")}
              </Link>
              <Link
                href="/patient/account"
                className="uv-btn-primary h-9 px-4 text-xs"
              >
                {t("nav.account")}
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="uv-nav-link">
                {t("nav.signIn")}
              </Link>
              <Link
                href="/register"
                className="uv-btn-primary h-9 px-4 text-xs"
              >
                {t("nav.startFree")}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
