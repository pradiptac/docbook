import type { MessageKey } from "@docbook/i18n";
import {
  BarChart3,
  Boxes,
  Building2,
  CalendarDays,
  CalendarX2,
  CreditCard,
  FileText,
  FlaskConical,
  GraduationCap,
  Hash,
  KeyRound,
  Landmark,
  Languages,
  LayoutDashboard,
  Link2,
  Mail,
  Map,
  MessageSquare,
  Package,
  Receipt,
  ScrollText,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Star,
  Stethoscope,
  Ticket,
  UserRound,
  Users,
  Wallet,
  Webhook,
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
        href: "/register/doctor",
        label: "Profile & onboarding",
        labelKey: "portal.editOnboarding",
        icon: UserRound,
      },
      {
        href: "/doctor/subscription",
        label: "Billing",
        labelKey: "portal.subscription",
        icon: CreditCard,
      },
    ],
  },
  {
    label: "Developers",
    items: [
      {
        href: "/doctor/api-keys",
        label: "API keys",
        labelKey: "portal.apiKeys",
        icon: KeyRound,
      },
      {
        href: "/doctor/oauth-clients",
        label: "OAuth clients",
        labelKey: "portal.oauthClients",
        icon: ShieldCheck,
      },
      {
        href: "/doctor/webhooks",
        label: "Webhooks",
        labelKey: "portal.webhooks",
        icon: Webhook,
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
        href: "/register/clinic",
        label: "Clinic profile",
        labelKey: "portal.editOnboarding",
        icon: Building2,
      },
      {
        href: "/clinic/subscription",
        label: "Billing",
        labelKey: "portal.subscription",
        icon: CreditCard,
      },
    ],
  },
  {
    label: "Developers",
    ownerOnly: true,
    items: [
      {
        href: "/clinic/api-keys",
        label: "API keys",
        labelKey: "portal.apiKeys",
        icon: KeyRound,
      },
      {
        href: "/clinic/oauth-clients",
        label: "OAuth clients",
        labelKey: "portal.oauthClients",
        icon: ShieldCheck,
      },
      {
        href: "/clinic/webhooks",
        label: "Webhooks",
        labelKey: "portal.webhooks",
        icon: Webhook,
      },
    ],
  },
];

const ADMIN_NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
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
      { href: "/admin/users", label: "Users", icon: Users },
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
      { href: "/admin/plans", label: "Plans", icon: Receipt },
      {
        href: "/admin/subscriptions",
        label: "Subscriptions",
        icon: CreditCard,
      },
    ],
  },
  {
    label: "Catalog",
    items: [
      {
        href: "/admin/specialities",
        label: "Specializations",
        icon: Stethoscope,
      },
      {
        href: "/admin/qualifications",
        label: "Qualifications",
        icon: GraduationCap,
      },
      { href: "/admin/departments", label: "Departments", icon: Building2 },
      { href: "/admin/councils", label: "Councils", icon: Landmark },
      { href: "/admin/languages", label: "Languages", icon: Languages },
      { href: "/admin/states", label: "States", icon: Map },
    ],
  },
  {
    label: "Messaging & SEO",
    items: [
      { href: "/admin/templates", label: "Templates", icon: Mail },
      { href: "/admin/dlt", label: "DLT SMS", icon: MessageSquare },
      { href: "/admin/seo", label: "SEO", icon: Search },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/admin/settings", label: "Settings", icon: Settings },
      { href: "/admin/jobs", label: "Jobs", icon: Server },
      { href: "/admin/sandbox", label: "Sandbox", icon: Boxes },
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
