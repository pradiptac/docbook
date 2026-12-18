"use client";

import Link from "next/link";
import type { MessageKey } from "@docbook/i18n";
import { BrandMark } from "@/components/branding/brand-mark";
import { useT } from "@/components/i18n/locale-provider";
import { SoftwareNotice } from "@/components/layout/software-notice";

const COLUMNS: Array<{
  title: MessageKey;
  links: Array<{ href: string; label: MessageKey }>;
}> = [
  {
    title: "home.footerPatients",
    links: [
      { href: "/search", label: "nav.findCare" },
      { href: "/login", label: "nav.signIn" },
      { href: "/register", label: "nav.startFree" },
      { href: "/assistant", label: "home.askAssistant" },
    ],
  },
  {
    title: "home.footerProviders",
    links: [
      { href: "/register/doctor", label: "home.doctor" },
      { href: "/register/clinic", label: "home.clinic" },
      { href: "/api-docs", label: "home.apiDocs" },
    ],
  },
  {
    title: "home.footerHelp",
    links: [{ href: "/support", label: "home.supportLink" }],
  },
];

export function SiteFooter({
  platformName,
  tagline,
  logoUrl,
  logoDarkUrl,
}: {
  platformName?: string;
  /** Admin `general.tagline`; blank falls back to home.footerTagline. */
  tagline?: string | null;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
} = {}) {
  const t = useT();
  const line = tagline?.trim() ? tagline.trim() : t("home.footerTagline");
  return (
    <footer className="border-t border-black/10 bg-[var(--db-cream,#F8F4ED)]">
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
          <p className="max-w-xs text-sm text-neutral-600">{line}</p>
        </div>
        {COLUMNS.map((col) => (
          <nav
            key={col.title}
            aria-label={t(col.title)}
            className="flex flex-col gap-3"
          >
            <p className="text-sm font-semibold text-neutral-950">
              {t(col.title)}
            </p>
            <ul className="flex flex-col gap-2">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-neutral-600 underline-offset-4 transition-colors hover:text-neutral-950 hover:underline"
                  >
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-black/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <SoftwareNotice />
          <p className="text-xs text-neutral-500">
            {t("common.patientsAlwaysFree")}
          </p>
        </div>
      </div>
    </footer>
  );
}
