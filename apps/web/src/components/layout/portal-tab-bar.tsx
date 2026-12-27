"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  FilePenLine,
  UserPlus,
  Banknote,
  Home,
  LayoutDashboard,
  Settings,
  Users,
  CalendarX2,
} from "lucide-react";
import type { NavArea } from "./nav-config";
import { useT } from "@/components/i18n/locale-provider";
import { TabQuickAdd, type QuickAddItem } from "./tab-quick-add";

type Tab = {
  href: string;
  label: string;
  icon: typeof Home;
  match: (path: string) => boolean;
};

const DOCTOR_TABS: Tab[] = [
  {
    href: "/doctor",
    label: "Home",
    icon: Home,
    match: (p) => p === "/doctor",
  },
  {
    href: "/doctor/appointments",
    label: "Queue",
    icon: CalendarDays,
    match: (p) => p.startsWith("/doctor/appointments"),
  },
  {
    href: "/doctor/prescriptions",
    label: "Patients",
    icon: Users,
    match: (p) =>
      p.startsWith("/doctor/prescriptions") || p.startsWith("/doctor/reviews"),
  },
  {
    href: "/doctor/analytics",
    label: "Insights",
    icon: LayoutDashboard,
    match: (p) => p.startsWith("/doctor/analytics"),
  },
  {
    href: "/doctor/account",
    label: "Account",
    icon: Settings,
    match: (p) =>
      p.startsWith("/doctor/account") ||
      p.startsWith("/doctor/subscription") ||
      p.startsWith("/doctor/api-keys") ||
      p.startsWith("/doctor/webhooks"),
  },
];

/** A doctor's assistant: queue, patients, schedule and their own account. */
const ASSISTANT_TABS: Tab[] = [
  { href: "/doctor/appointments", label: "Queue", icon: CalendarDays, match: (p) => p.startsWith("/doctor/appointments") },
  { href: "/doctor/patients", label: "Patients", icon: Users, match: (p) => p.startsWith("/doctor/patients") },
  { href: "/doctor/schedule-exceptions", label: "Schedule", icon: CalendarX2, match: (p) => p.startsWith("/doctor/schedule-exceptions") },
  { href: "/doctor/account", label: "Account", icon: Settings, match: (p) => p.startsWith("/doctor/account") },
];

const CLINIC_TABS: Tab[] = [
  {
    href: "/clinic",
    label: "Home",
    icon: Home,
    match: (p) => p === "/clinic",
  },
  {
    href: "/clinic/appointments",
    label: "Queue",
    icon: CalendarDays,
    match: (p) => p.startsWith("/clinic/appointments"),
  },
  {
    href: "/clinic/opd-counters",
    label: "OPD",
    icon: LayoutDashboard,
    match: (p) => p.startsWith("/clinic/opd-counters"),
  },
  {
    href: "/clinic/analytics",
    label: "Insights",
    icon: Users,
    match: (p) => p.startsWith("/clinic/analytics"),
  },
  {
    href: "/clinic/account",
    label: "Account",
    icon: Settings,
    match: (p) =>
      p.startsWith("/clinic/account") ||
      p.startsWith("/clinic/subscription") ||
      p.startsWith("/clinic/staff") ||
      p.startsWith("/clinic/api-keys"),
  },
];

/** Mobile bottom tabs for doctor/clinic portals (max 5). Admin uses the drawer. */
export function PortalTabBar({
  area,
  assistant = false,
}: {
  area: Extract<NavArea, "doctor" | "clinic">;
  assistant?: boolean;
}) {
  const pathname = usePathname() ?? "/";
  const t = useT();
  const tabs = area === "doctor" ? (assistant ? ASSISTANT_TABS : DOCTOR_TABS) : CLINIC_TABS;
  const quickAdd: QuickAddItem[] =
    area === "clinic"
      ? [
          { href: "/clinic/front-desk", label: t("nav.qaWalkIn"), icon: UserPlus, hue: "teal" },
          { href: "/clinic/appointments", label: t("portal.opdQueue"), icon: CalendarCheck, hue: "sky" },
          { href: "/clinic/patients", label: t("nav.qaPatients"), icon: Users, hue: "lavender" },
          { href: "/clinic/day-close", label: t("nav.qaDayClose"), icon: Banknote, hue: "amber" },
        ]
      : assistant
        ? [
            { href: "/doctor/appointments", label: t("nav.qaWalkIn"), icon: UserPlus, hue: "teal" },
            { href: "/doctor/schedule-exceptions", label: t("nav.qaSchedule"), icon: CalendarClock, hue: "sky" },
          ]
        : [
            { href: "/doctor/appointments", label: t("nav.qaWalkIn"), icon: UserPlus, hue: "teal" },
            { href: "/doctor/prescriptions", label: t("nav.qaWriteRx"), icon: FilePenLine, hue: "lavender" },
            { href: "/doctor/slots", label: t("nav.qaSchedule"), icon: CalendarClock, hue: "sky" },
            { href: "/doctor/patients", label: t("nav.qaPatients"), icon: Users, hue: "mint" },
          ];
  const middle = Math.floor(tabs.length / 2);

  return (
    <nav className="uv-tab-bar md:hidden" data-cols={tabs.length + 1} aria-label="Portal">
      {tabs.map((tab, i) => {
        const active = tab.match(pathname);
        const Icon = tab.icon;
        const link = (
          <Link
            key={tab.href}
            href={tab.href}
            className={`uv-tab-item ${active ? "is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="size-[22px]" aria-hidden />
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
