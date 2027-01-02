import { SETTINGS_DEFS } from "@docbook/business-logic";
import {
  BRANDING_ASSET_FIELD_KEYS,
  SETTINGS_FIELD_HINTS,
  SETTINGS_FIELD_LABELS,
  SETTINGS_SECTIONS,
} from "@/app/admin/settings/settings-meta";

export type AdminPart = {
  label: string;
  /** Where it is, shown under the label. */
  where: string;
  href: string;
  /** Menu page it belongs to; hidden while that page is not in the menu. */
  page: string;
  kind: "section" | "setting" | "action";
  /** Element id to scroll to, or the heading text. */
  anchor?: string;
  heading?: string;
  words?: string;
};

/** Id of a settings field on its page. */
export const settingAnchor = (key: string) => `setting-${key}`;

/** [page, page name, headings on it (exact text)] */
export const PAGE_HEADINGS: [string, string, string[]][] = [
  ["/admin/engagement", "Patient engagement", ["Engaged patients by week", "Challenges started (8 weeks)", "Most shown tips"]],
  ["/admin/whatsapp", "WhatsApp", ["Approved templates needed", "Recent messages"]],
  ["/admin/consults", "Instant consults", ["Prices"]],
  ["/admin/coupons", "Coupons", ["All coupons"]],
  ["/admin/payments", "Payments", ["Medical travel coordination fees"]],
  ["/admin/care-plans", "Care plans", ["Plans", "Subscribers"]],
  ["/admin/demo-data", "Demo data", ["Purge demo data"]],
  ["/admin/privacy-requests", "Privacy requests", ["Recently closed"]],
  ["/admin/newsletter", "Newsletter", ["Monthly patient digest", "Product update for doctors and clinics", "Sends"]],
  ["/admin/subscriptions", "Subscriptions", ["Complimentary grant"]],
  [
    "/admin/travel-report",
    "Medical travel report",
    ["Trips that need attention", "Is everything in place?", "Open trips by stage", "Coordination fee", "Bookings and record sharing"],
  ],
  ["/admin/analytics?tab=overview", "Analytics", ["Visitors, page views and bookings", "From visit to booking"]],
  [
    "/admin/analytics?tab=traffic",
    "Analytics, Traffic",
    [
      "Where visitors come from",
      "Most viewed pages",
      "Pages people land on first",
      "Referrers",
      "Campaigns (UTM tags)",
      "Devices",
      "Visitor cities and languages",
    ],
  ],
  [
    "/admin/analytics?tab=search",
    "Analytics, Search and content",
    ["What people search for", "Searches that found nothing", "Cities people search in", "Steps visitors took"],
  ],
  [
    "/admin/analytics?tab=bookings",
    "Analytics, Bookings and revenue",
    ["Bookings per day", "Visit type", "Most booked doctors", "Revenue by product", "Payments by status (14 days)"],
  ],
  ["/admin/settings?section=storage", "Settings, Storage", ["How storage works"]],
  ["/admin/settings?section=seo", "Settings, SEO", ["Search and AI readiness"]],
];

/** [label, where, link, extra words] */
const TABS: [string, string, string, string?][] = [
  ["Traffic", "Analytics", "/admin/analytics?tab=traffic", "visitors"],
  ["Search and content", "Analytics", "/admin/analytics?tab=search"],
  ["Bookings and revenue", "Analytics", "/admin/analytics?tab=bookings", "money sales"],
  ["Patients", "Users", "/admin/users?role=PATIENT"],
  ["Doctor accounts", "Users", "/admin/users?role=DOCTOR"],
  ["Clinic owners", "Users", "/admin/users?role=CLINIC_OWNER"],
  ["Clinic staff", "Users", "/admin/users?role=CLINIC_STAFF", "reception"],
  ["Super Admins", "Users", "/admin/users?role=SUPER_ADMIN"],
  ["Upcoming appointments", "Appointments", "/admin/appointments?view=upcoming"],
  ["Completed appointments", "Appointments", "/admin/appointments?view=completed"],
  ["Cancelled appointments", "Appointments", "/admin/appointments?view=cancelled"],
  ["No-shows", "Appointments", "/admin/appointments?view=noshow", "missed"],
  ["Home page builder", "CMS Pages", "/cms-builder/frontpage", "hero homepage frontpage photo slider sections new look"],
  ["Page builder", "CMS Pages", "/admin/cms?category=builder", "landing new page"],
  ["Homepage CMS (classic)", "CMS Pages, Home", "/admin/cms?category=home&tab=content"],
  ["Home templates", "CMS Pages, Home", "/admin/cms?category=home&tab=templates"],
  ["Doctor landing templates", "CMS Pages, Landing", "/admin/cms?category=landing&tab=doctor"],
  ["Clinic landing templates", "CMS Pages, Landing", "/admin/cms?category=landing&tab=clinic"],
  ["For doctors page", "CMS Pages, Join pages", "/admin/cms?category=join&tab=doctor"],
  ["For clinics page", "CMS Pages, Join pages", "/admin/cms?category=join&tab=clinic"],
  ["General pages", "CMS Pages, General", "/admin/cms?category=general&tab=pages", "about privacy terms"],
  ["Site options", "CMS Pages, General", "/admin/cms?category=general&tab=site", "header menu icons"],
  ["Media", "CMS Pages", "/admin/cms?category=media", "images pictures files upload"],
  ["Leads", "CMS Pages", "/admin/cms?category=leads", "forms enquiries"],
  ["DLT SMS templates", "Settings, SMS & DLT", "/admin/settings?section=sms&tab=dlt-templates"],
  ["Specialities", "Settings, Master data", "/admin/settings?section=master-data&catalog=specialities"],
  ["Qualifications", "Settings, Master data", "/admin/settings?section=master-data&catalog=qualifications", "degree"],
  ["Departments", "Settings, Master data", "/admin/settings?section=master-data&catalog=departments"],
  ["Councils", "Settings, Master data", "/admin/settings?section=master-data&catalog=councils", "medical council registration"],
  ["Insurers and TPAs", "Settings, Master data", "/admin/settings?section=master-data&catalog=insurers", "insurance"],
  ["Spoken languages", "Settings, Localization", "/admin/settings?section=localization&catalog=languages"],
  ["States", "Settings, Localization", "/admin/settings?section=localization&catalog=states"],
  ["Notification templates", "Settings, Templates", "/admin/settings?section=templates&tab=notifications", "email sms message"],
  ["SEO pages", "Settings, Templates", "/admin/settings?section=templates&tab=seo", "meta title description"],
  ["Sandbox", "Settings, Integrations", "/admin/settings?section=integrations&tab=sandbox", "test api tenants"],
  ["Protected env", "Settings, Integrations", "/admin/settings?section=integrations&tab=env", "environment variables"],
];

const ACTIONS: [string, string, string, string?][] = [
  ["Add a doctor", "Doctors", "/admin/doctors/new", "new create register"],
  ["Add a clinic", "Clinics & Hospitals", "/admin/clinics/new", "new create register hospital"],
  ["Add a test to the guide", "Test guide", "/admin/test-guide/new", "new create lab blood test information"],
  ["Write a health article", "Health articles", "/admin/articles/new", "new create blog"],
];

const pageOf = (href: string) => (href.startsWith("/cms-builder") ? "/admin/cms" : href.split("?")[0]!);

/** Settings groups edited outside Admin → Settings. */
const ELSEWHERE: Record<string, { href: string; where: string }> = {
  site: { href: "/admin/cms?category=general&tab=site", where: "CMS Pages, Site options" },
  join_doctor: { href: "/admin/cms?category=join&tab=doctor", where: "CMS Pages, For doctors page" },
  join_clinic: { href: "/admin/cms?category=join&tab=clinic", where: "CMS Pages, For clinics page" },
};

function settingParts(): AdminPart[] {
  return Object.entries(SETTINGS_DEFS).flatMap(([category, defs]) => {
    const section = SETTINGS_SECTIONS.find((s) => s.id === category);
    const at =
      ELSEWHERE[category] ?? (section ? { href: `/admin/settings?section=${category}`, where: `Settings, ${section.label}` } : null);
    if (!at) return [];
    return defs.map((def) => ({
      label: SETTINGS_FIELD_LABELS[def.key] ?? def.key,
      where: at.where,
      href: at.href,
      page: pageOf(at.href),
      kind: "setting" as const,
      anchor: BRANDING_ASSET_FIELD_KEYS.has(def.key) ? undefined : settingAnchor(def.key),
      words: `${def.key.replace(/[._]/g, " ")} ${SETTINGS_FIELD_HINTS[def.key] ?? ""}`,
    }));
  });
}

/** Everything inside the admin pages that the menu does not list: tabs, sections and single settings. */
export function adminSearchParts(): AdminPart[] {
  const link =
    (kind: "section" | "action") =>
    ([label, where, href, words]: (typeof TABS)[number]): AdminPart => ({
      label,
      where,
      href,
      page: pageOf(href),
      kind,
      words,
    });
  return [
    ...ACTIONS.map(link("action")),
    ...SETTINGS_SECTIONS.map((s): AdminPart => ({
      label: s.label,
      where: "Settings",
      href: `/admin/settings?section=${s.id}`,
      page: "/admin/settings",
      kind: "section",
      words: s.description,
    })),
    ...TABS.map(link("section")),
    ...PAGE_HEADINGS.flatMap(([href, where, headings]) =>
      headings.map((heading): AdminPart => ({ label: heading, where, href, page: pageOf(href), kind: "section", heading })),
    ),
    ...settingParts(),
  ];
}
