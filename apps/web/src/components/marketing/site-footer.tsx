"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { MessageKey } from "@docbook/i18n";
import { BrandMark } from "@/components/branding/brand-mark";
import { useT } from "@/components/i18n/locale-provider";
import { SoftwareNotice } from "@/components/layout/software-notice";
import { NewsletterSignup } from "@/components/newsletter/newsletter-signup";
import { AppStoreButtons } from "./store-buttons";

const COLUMNS: Array<{
  title: MessageKey;
  links: Array<{ href: string; label: MessageKey }>;
}> = [
  {
    title: "home.footerPatients",
    links: [
      { href: "/search", label: "nav.findCare" },
      { href: "/consult", label: "consult.consultNow" },
      { href: "/find-by-problem", label: "discover.findByProblem" },
      { href: "/lab-tests", label: "labs.title" },
      { href: "/health-checkups", label: "labs.healthCheckups" },
      { href: "/test-guide", label: "testGuide.navLabel" },
      { href: "/cities", label: "discover.allCities" },
      { href: "/login", label: "nav.signIn" },
      { href: "/register", label: "nav.startFree" },
      { href: "/assistant", label: "home.askAssistant" },
    ],
  },
  {
    title: "home.footerProviders",
    links: [
      { href: "/for-doctors", label: "home.doctor" },
      { href: "/for-clinics", label: "home.clinic" },
      { href: "/health/write-for-us", label: "articles.writeForUs" },
      { href: "/api-docs", label: "home.apiDocs" },
    ],
  },
  {
    title: "home.footerHelp",
    links: [
      { href: "/questions", label: "qa.navLabel" },
      { href: "/events", label: "engage.evNav" },
      { href: "/health", label: "articles.navLabel" },
      { href: "/how-it-works", label: "discover.howItWorks" },
      { href: "/support", label: "home.supportLink" },
      { href: "/privacy", label: "home.privacyPolicy" },
    ],
  },
];

const TRAVEL_PARTNERS = { href: "/for-travel-partners", label: "tourism.partner.title" } as const;

export function SiteFooter({
  travelPartners = false,
  platformName,
  tagline,
  logoUrl,
  logoDarkUrl,
  playStoreUrl,
  appStoreUrl,
  androidApkUrl,
}: {
  /** Show the link for hotels, transport and other travel partners. */
  travelPartners?: boolean;
  platformName?: string;
  /** Admin `general.tagline`; blank falls back to home.footerTagline. */
  tagline?: string | null;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  /** Admin `general.play_store_url` / `general.app_store_url`. */
  playStoreUrl?: string | null;
  appStoreUrl?: string | null;
  androidApkUrl?: string | null;
} = {}) {
  const t = useT();
  const line = tagline?.trim() ? tagline.trim() : t("home.footerTagline");
  return (
    <footer className="border-t border-border bg-[var(--db-cream,#F8F4ED)]">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
        <div className="flex flex-col gap-3">
          <BrandMark
            href="/"
            name={platformName?.trim() || t("common.brand")}
            logoUrl={logoUrl}
            logoDarkUrl={logoDarkUrl}
            className="w-fit font-sans text-xl"
            size="lg"
          />
          <p className="max-w-xs text-sm text-muted-foreground">{line}</p>
          <div className="mt-2">
            <NewsletterSignup />
          </div>
          {playStoreUrl || appStoreUrl || androidApkUrl ? (
            <div className="mt-3 flex flex-col gap-2.5">
              <p className="text-sm font-semibold text-foreground">
                {t("home.getTheApp")}
              </p>
              <AppStoreButtons playStoreUrl={playStoreUrl} appStoreUrl={appStoreUrl} androidApkUrl={androidApkUrl} size="sm" />
            </div>
          ) : null}
        </div>
        {COLUMNS.map((col) => (
          <nav
            key={col.title}
            aria-label={t(col.title)}
            className="flex flex-col gap-3"
          >
            <p className="text-sm font-semibold text-foreground">
              {t(col.title)}
            </p>
            <ul className="flex flex-col gap-2">
              {(travelPartners && col.title === "home.footerProviders" ? [...col.links, TRAVEL_PARTNERS] : col.links).map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <SoftwareNotice />
          <p className="text-xs text-muted-foreground">
            {t("common.patientsAlwaysFree")}
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Store download button (plain styling, opens the store listing). */
export function StoreBadge({
  href,
  kicker,
  store,
  icon,
}: {
  href: string;
  kicker: string;
  store: string;
  icon: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-neutral-950 px-3.5 text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
    >
      {icon}
      <span className="flex flex-col leading-tight">
        <span className="text-[10px] tracking-wide text-white/75">{kicker}</span>
        <span className="text-sm font-semibold">{store}</span>
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function PlayGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor">
      <path d="M5 3.5v17a.5.5 0 0 0 .76.43l14-8.5a.5.5 0 0 0 0-.86l-14-8.5A.5.5 0 0 0 5 3.5Z" />
    </svg>
  );
}
