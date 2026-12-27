"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartPulse, Pill, Search, ShieldPlus } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { TabQuickAdd, type QuickAddItem } from "./tab-quick-add";

function TabIcon({ name, active }: { name: string; active: boolean }) {
  const stroke = active ? "currentColor" : "currentColor";
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16.5 16.5 3.5 3.5" />
        </svg>
      );
    case "visits":
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 19.5c1.8-3.2 4.2-4.5 7-4.5s5.2 1.3 7 4.5" />
        </svg>
      );
  }
}

export function MobileTabBar() {
  const pathname = usePathname() ?? "/";
  const t = useT();

  const tabs = [
    {
      href: "/patient",
      key: "home" as const,
      label: t("nav.home"),
      match: (p: string) => p === "/patient",
    },
    {
      href: "/search",
      key: "search" as const,
      label: t("nav.search"),
      match: (p: string) =>
        p.startsWith("/search") ||
        p.startsWith("/doctor/") ||
        p.startsWith("/clinic/") ||
        p.startsWith("/book/"),
    },
    {
      href: "/patient/appointments",
      key: "visits" as const,
      label: t("nav.visits"),
      match: (p: string) => p.startsWith("/patient/appointments"),
    },
    {
      href: "/patient/account",
      key: "account" as const,
      label: t("nav.account"),
      match: (p: string) =>
        p.startsWith("/patient/account") || p.startsWith("/patient/family"),
    },
  ];

  const quickAdd: QuickAddItem[] = [
    { href: "/search", label: t("nav.qaBookVisit"), icon: Search, hue: "teal" },
    { href: "/patient/health", label: t("nav.qaAddReading"), icon: HeartPulse, hue: "rose" },
    { href: "/patient/medicines", label: t("nav.qaAddMedicine"), icon: Pill, hue: "lavender" },
    { href: "/patient/emergency", label: t("nav.qaEmergencyCard"), icon: ShieldPlus, hue: "peach" },
  ];
  const middle = Math.floor(tabs.length / 2);

  return (
    <nav className="uv-tab-bar md:hidden" data-cols={tabs.length + 1} aria-label="Primary">
      {tabs.map((tab, i) => {
        const active = tab.match(pathname);
        const link = (
          <Link
            key={tab.href}
            href={tab.href}
            className={`uv-tab-item ${active ? "is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <TabIcon name={tab.key} active={active} />
            <span>{tab.label}</span>
          </Link>
        );
        return i === middle ? (
          <Fragment key={tab.href}>
            <TabQuickAdd items={quickAdd} label={t("nav.quickAdd")} closeLabel={t("nav.quickAddClose")} />
            {link}
          </Fragment>
        ) : (
          link
        );
      })}
    </nav>
  );
}
