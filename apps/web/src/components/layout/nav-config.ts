import type { MessageKey } from "@docbook/i18n";
import {
  BarChart3,
  Building2,
  CalendarDays,
  CalendarX2,
  CreditCard,
  FileText,
  FlaskConical,
  Hash,
  LayoutDashboard,
  Link2,
  Package,
  ScrollText,
  Server,
  Settings,
  ShieldCheck,
  Star,
  Stethoscope,
  Ticket,
  Users,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavArea = "doctor" | "clinic" | "admin";

export type NavItem = {
  href: string;
  label: string;
  labelKey?: MessageKey;
  icon: LucideIcon;
  /** Clinic owners (and Super Admins) only; hidden for clinic staff. */
  ownerOnly?: boolean;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
  ownerOnly?: boolean;
};

const DOCTOR_NAV: NavGroup[] = [
  {
    label: "Practice",
    items: [
      { href: "/doctor", label: "Dashboard", icon: LayoutDashboard },
      {
        href: "/doctor/appointments",
        label: "Day queue",
        labelKey: "portal.dayQueue",
        icon: CalendarDays,
      },
      {
        href: "/doctor/telemedicine",
        label: "Telemedicine",
        icon: Video,
      },
      {
        href: "/doctor/schedule-exceptions",
        label: "Schedule exceptions",
        icon: CalendarX2,
      },
      {
        href: "/doctor/prescriptions",
        label: "Prescriptions",
        labelKey: "portal.prescriptions",
        icon: FileText,
      },
      {
        href: "/doctor/analytics",
        label: "Analytics",
        labelKey: "portal.analytics",
        icon: BarChart3,
      },
    ],
  },
  {
    label: "Network",
    items: [
      {
        href: "/doctor/associations",
        label: "Clinic associations",
        labelKey: "portal.clinicAssociations",
        icon: Link2,
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        href: "/doctor/settings",
        label: "Settings",
        icon: Settings,
      },
    ],
  },
];

const CLINIC_NAV: NavGroup[] = [
  {
    label: "Operations",
    items: [
      { href: "/clinic", label: "Dashboard", icon: LayoutDashboard },
      {
        href: "/clinic/appointments",
        label: "OPD queue",
        labelKey: "portal.opdQueue",
        icon: CalendarDays,
      },
      {
        href: "/clinic/telemedicine",
        label: "Telemedicine",
        icon: Video,
      },
      {
        href: "/clinic/analytics",
        label: "Analytics",
        labelKey: "portal.analytics",
        icon: BarChart3,
      },
      {
        href: "/clinic/lab-orders",
        label: "Lab orders",
        icon: FlaskConical,
        ownerOnly: true,
      },
      {
        href: "/clinic/inventory",
        label: "Inventory",
        icon: Package,
        ownerOnly: true,
      },
      {
        href: "/clinic/opd-counters",
        label: "OPD counters",
        icon: Hash,
        ownerOnly: true,
      },
    ],
  },
  {
    label: "Team",
    ownerOnly: true,
    items: [
      {
        href: "/clinic/associations",
        label: "Doctor associations",
        labelKey: "portal.doctorAssociations",
        icon: Stethoscope,
      },
      {
        href: "/clinic/staff",
        label: "Staff",
        labelKey: "portal.staff",
        icon: Users,
      },
    ],
  },
  {
    label: "Account",
    ownerOnly: true,
    items: [
      {
        href: "/clinic/settings",
        label: "Settings",
        icon: Settings,
      },
    ],
  },
];

/** Directory + Settings hub: 14 items. */
const ADMIN_NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Directory",
    items: [
      { href: "/admin/doctors", label: "Doctors", icon: Stethoscope },
      {
        href: "/admin/clinics",
        label: "Clinics & Hospitals",
        icon: Building2,
      },
      { href: "/admin/users", label: "Users", icon: Users },
    ],
  },
  {
    label: "Trust & safety",
    items: [
      {
        href: "/admin/verifications",
        label: "Verifications",
        icon: ShieldCheck,
      },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
      { href: "/admin/tickets", label: "Support tickets", icon: Ticket },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        href: "/admin/appointments",
        label: "Appointments",
        icon: CalendarDays,
      },
      { href: "/admin/payments", label: "Payments", icon: Wallet },
      {
        href: "/admin/subscriptions",
        label: "Subscriptions",
        icon: CreditCard,
      },
      { href: "/admin/jobs", label: "Jobs", icon: Server },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/admin/cms", label: "CMS Pages", icon: FileText },
      { href: "/admin/demo-data", label: "Demo data", icon: FlaskConical },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const AREA_LABEL: Record<NavArea, string> = {
  doctor: "Doctor",
  clinic: "Clinic",
  admin: "Super Admin",
};

/**
 * Nav groups for a portal area. `clinicStaff` hides owner-only clinic
 * destinations (the pages themselves still enforce the role check).
 */
export function navGroupsFor(
  area: NavArea,
  { clinicStaff = false }: { clinicStaff?: boolean } = {},
): NavGroup[] {
  const groups =
    area === "doctor" ? DOCTOR_NAV : area === "clinic" ? CLINIC_NAV : ADMIN_NAV;
  if (!clinicStaff) return groups;
  return groups
    .filter((g) => !g.ownerOnly)
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.ownerOnly) }))
    .filter((g) => g.items.length > 0);
}

/** Longest-prefix match so `/doctor` is not active on `/doctor/analytics`. */
export function activeHref(
  groups: NavGroup[],
  pathname: string,
): string | null {
  let best: string | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      const match =
        pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (match && (!best || item.href.length > best.length)) best = item.href;
    }
  }
  return best;
}
