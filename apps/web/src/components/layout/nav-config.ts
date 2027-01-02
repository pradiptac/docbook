import type { MessageKey } from "@docbook/i18n";
import {
  Lightbulb,
  Trophy as TrophyIcon,
  CalendarCheck as CalendarCheckIcon,
  Gauge as GaugeIcon,
  MessageSquareText,
  Banknote,
  CalendarRange,
  Activity as ActivityIcon,
  Waypoints,
  ClipboardCheck,
  BellRing,
  ClipboardList,
  Bell,
  UsersRound,
  BarChart3,
  Fingerprint,
  Heart,
  Home,
  Lock,
  MessageSquareReply,
  Pill,
  QrCode,
  Receipt,
  Hourglass,
  Bug,
  Building2,
  CalendarDays,
  CalendarX2,
  CreditCard,
  DatabaseBackup,
  FileText,
  FlaskConical,
  Hash,
  LayoutDashboard,
  Luggage,
  Link2,
  Package,
  ScrollText,
  Server,
  Settings,
  ShieldCheck,
  ShieldUser,
  Star,
  Stethoscope,
  Ticket,
  Users,
  Video,
  Wallet,
  type LucideIcon,
  AlarmClock,
  HeartPulse,
  TrendingUp,
  Contact,
  IndianRupee,
  Smile,
  Syringe,
  Baby,
  BookOpenText,
  CalendarHeart,
  Droplet,
  MessagesSquare,
  Megaphone,
  CalendarCheck,
  CalendarClock,
  BookUser,
  MessageCircle,
  MonitorPlay,
  Zap,
  MessageCircleQuestion,
  NotebookPen,
  Mails,
  HeartHandshake,
  Gift,
  Sparkles,
  TicketPercent,
  Droplets,
  Code2,
  Landmark,
  History,
  CircleUserRound,
  Target,
  ShieldPlus,
  FileSearch,
  Dumbbell,
  HandHeart,
  Footprints,
  CigaretteOff,
  Wind,
  Leaf,
  Salad,
  Bone,
  Plane,
  Handshake,
  Store,
} from "lucide-react";

export type NavArea = "doctor" | "clinic" | "admin" | "patient" | "coordinator" | "partner";

/** Nav entries behind an admin on/off setting. */
export type NavFeature = "carePlans" | "referrals" | "labs" | "wellness" | "activity" | "reach" | "labPortal" | "simple" | "tourism" | "tourismDesk" | "tourismRecords" | "tourismRequests" | "tourismPartner" | "tourismBusiness";

/** Plan H1: the short patient menu in Simple mode, in this order, as one open list. */
const SIMPLE_PATIENT_HREFS = [
  "/patient",
  "/patient/appointments",
  "/patient/medicines",
  "/patient/check-in",
  "/patient/prescriptions",
  "/patient/health",
  "/patient/family",
  "/patient/emergency",
  "/patient/account",
];

export type NavItem = {
  href: string;
  label: string;
  labelKey?: MessageKey;
  icon: LucideIcon;
  /** Clinic owners (and Super Admins) only; hidden for clinic staff. */
  ownerOnly?: boolean;
  /** Shown only while this feature is switched on. */
  feature?: NavFeature;
};

export type NavGroup = {
  label: string;
  labelKey?: MessageKey;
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
        href: "/doctor/instant",
        label: "Instant consults",
        labelKey: "consult.dTitle",
        icon: Zap,
      },
      {
        href: "/doctor/telemedicine",
        label: "Telemedicine",
        icon: Video,
      },
      { href: "/doctor/prep", label: "Prepare for the day", icon: ClipboardCheck },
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
      { href: "/doctor/refills", label: "Refill requests", icon: Pill },
      { href: "/doctor/recall", label: "Recall list", icon: BellRing },
      { href: "/doctor/slots", label: "Slots & no-shows", icon: CalendarCheck },
      { href: "/doctor/report-reviews", label: "Reports to look at", icon: FileSearch },
      {
        href: "/doctor/shared-records",
        label: "Shared for travel care",
        labelKey: "tourism.consent.docNav",
        icon: Plane,
        feature: "tourismRecords",
      },
      {
        href: "/doctor/travel-requests",
        label: "Travel care requests",
        labelKey: "tourism.req.nav",
        icon: Luggage,
        feature: "tourismRequests",
      },
      { href: "/doctor/opinions", label: "Second opinions", icon: MessageSquareText },
      { href: "/doctor/year", label: "Year in review", icon: Sparkles },
      { href: "/doctor/programs", label: "Health programmes", icon: ClipboardList },
      { href: "/doctor/referrals", label: "Referrals", icon: Waypoints },
      {
        href: "/doctor/analytics",
        label: "Analytics",
        labelKey: "portal.analytics",
        icon: BarChart3,
      },
      { href: "/doctor/week", label: "Your week", icon: CalendarRange },
      { href: "/doctor/insights", label: "Insights", icon: TrendingUp },
      { href: "/doctor/outcomes", label: "Patient outcomes", icon: HeartPulse },
      { href: "/doctor/older-patients", label: "Older patients", icon: HandHeart },
      { href: "/doctor/quit-support", label: "Trying to quit", icon: CigaretteOff },
      { href: "/doctor/breathing", label: "Breathing patients", icon: Wind },
      { href: "/doctor/mood-sleep", label: "Mood and sleep", icon: Leaf },
      { href: "/doctor/sugar-care", label: "Sugar and BP", icon: Droplet },
      { href: "/doctor/joint-care", label: "Joints and back", icon: Bone },
      { href: "/doctor/patients", label: "My patients", icon: Contact },
      { href: "/doctor/earnings", label: "Earnings", icon: IndianRupee },
      { href: "/doctor/reviews", label: "Reviews", icon: MessageSquareReply },
      { href: "/doctor/thank-you-notes", label: "Thank-you notes", icon: Heart },
      { href: "/doctor/feedback", label: "Feedback", icon: Smile },
      { href: "/doctor/messages", label: "Messages", icon: MessagesSquare },
      { href: "/doctor/quick-replies", label: "Quick replies", icon: Zap },
      { href: "/doctor/handouts", label: "Patient leaflets", icon: BookOpenText },
      { href: "/doctor/procedures", label: "Procedures", icon: CalendarClock },
      { href: "/doctor/exercises", label: "Home exercises", icon: Dumbbell },
      { href: "/doctor/diet", label: "Diet plans", icon: Salad },
      { href: "/doctor/events", label: "Camps and classes", icon: CalendarHeart },
      { href: "/doctor/questions", label: "Open questions", labelKey: "qa.dTitle", icon: MessageCircleQuestion },
      { href: "/doctor/articles", label: "My articles", labelKey: "articles.dTitle", icon: NotebookPen },
      { href: "/doctor/announcements", label: "Announcements", icon: Megaphone },
      { href: "/doctor/tips", label: "Health tips", icon: Lightbulb },
      { href: "/doctor/challenges", label: "Health challenges", icon: TrophyIcon },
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
      { href: "/doctor/share", label: "Share & QR", icon: QrCode },
      { href: "/doctor/booking-widget", label: "Booking widget", labelKey: "labs.navWidget", icon: Code2 },
      { href: "/doctor/reach", label: "Sponsored listing", labelKey: "labs.navReach", icon: Megaphone, feature: "reach" },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/doctor/account", label: "My account", icon: CircleUserRound },
      { href: "/doctor/assistants", label: "Assistants", icon: UsersRound },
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
      { href: "/clinic/front-desk", label: "Front desk", icon: MonitorPlay },
      { href: "/clinic/insights", label: "Today's summary", icon: TrendingUp, ownerOnly: true },
      { href: "/clinic/feedback", label: "Feedback", icon: Smile, ownerOnly: true },
      { href: "/clinic/patients", label: "Patients", icon: BookUser },
      { href: "/clinic/prescriptions", label: "Prescriptions", icon: FileText, ownerOnly: true },
      { href: "/clinic/recall", label: "Recall list", icon: BellRing, ownerOnly: true },
      { href: "/clinic/procedures", label: "Procedures", icon: CalendarClock, ownerOnly: true },
      { href: "/clinic/events", label: "Camps and classes", icon: CalendarHeart, ownerOnly: true },
      { href: "/clinic/home-plans", label: "Home plans", icon: HeartHandshake, ownerOnly: true },
      { href: "/clinic/older-patients", label: "Older patients", icon: HandHeart, ownerOnly: true },
      { href: "/clinic/quit-support", label: "Quit tobacco", icon: CigaretteOff, ownerOnly: true },
      { href: "/clinic/breathing", label: "Breathing care", icon: Wind, ownerOnly: true },
      { href: "/clinic/mood-sleep", label: "Mind and sleep care", icon: Leaf, ownerOnly: true },
      { href: "/clinic/sugar-care", label: "Sugar and BP care", icon: Droplet, ownerOnly: true },
      { href: "/clinic/joint-care", label: "Joint and back care", icon: Bone, ownerOnly: true },
      { href: "/clinic/slots", label: "Slots & no-shows", icon: CalendarCheck, ownerOnly: true },
      { href: "/clinic/year", label: "Year in review", icon: Sparkles, ownerOnly: true },
      { href: "/clinic/roster", label: "Roster", icon: CalendarClock },
      { href: "/clinic/attendance", label: "Attendance", icon: Fingerprint },
      { href: "/clinic/day-close", label: "Day close", icon: Banknote },
      { href: "/clinic/announcements", label: "Announcements", icon: Megaphone, ownerOnly: true },
      { href: "/clinic/tips", label: "Health tips", icon: Lightbulb, ownerOnly: true },
      { href: "/clinic/challenges", label: "Health challenges", icon: TrophyIcon, ownerOnly: true },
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
        href: "/clinic/reviews",
        label: "Reviews",
        icon: MessageSquareReply,
        ownerOnly: true,
      },
      {
        href: "/clinic/share",
        label: "Share & QR",
        icon: QrCode,
        ownerOnly: true,
      },
      {
        href: "/clinic/lab-tests",
        label: "Lab test bookings",
        labelKey: "labs.navLabPortal",
        icon: FlaskConical,
        feature: "labPortal",
      },
      {
        href: "/clinic/travel-requests",
        label: "Travel care requests",
        labelKey: "tourism.req.nav",
        icon: Luggage,
        feature: "tourismRequests",
      },
      {
        href: "/clinic/booking-widget",
        label: "Booking widget",
        labelKey: "labs.navWidget",
        icon: Code2,
        ownerOnly: true,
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
    items: [
      { href: "/clinic/account", label: "My account", icon: CircleUserRound },
      {
        href: "/clinic/settings",
        label: "Settings",
        icon: Settings,
        ownerOnly: true,
      },
      {
        href: "/clinic/payouts",
        label: "Payouts",
        icon: Landmark,
        ownerOnly: true,
      },
    ],
  },
];

export const PATIENT_NAV: NavGroup[] = [
  {
    label: "Home",
    labelKey: "engage.menuHome",
    items: [
      { href: "/patient", label: "Home", labelKey: "engage.menuHome", icon: Home },
      {
        href: "/patient/appointments",
        label: "Appointments",
        labelKey: "engage.appointments",
        icon: CalendarDays,
      },
      {
        href: "/patient/consults",
        label: "My consults",
        labelKey: "consult.myConsults",
        icon: MessageCircle,
      },
      {
        href: "/patient/telemedicine",
        label: "Video visits",
        labelKey: "engage.videoVisits",
        icon: Video,
      },
      {
        href: "/notifications",
        label: "Notifications",
        labelKey: "engage.notifications",
        icon: Bell,
      },
    ],
  },
  {
    label: "My care",
    labelKey: "engage.menuMyCare",
    items: [
      {
        href: "/patient/health",
        label: "Health record",
        labelKey: "engage.healthRecord",
        icon: HeartPulse,
      },
      { href: "/patient/timeline", label: "Health timeline", icon: History },
      { href: "/patient/check-in", label: "Daily check-in", labelKey: "engage.imokTitle", icon: HandHeart },
      { href: "/patient/falls", label: "Falls and home safety", labelKey: "engage.fallsTitle", icon: Footprints },
      { href: "/patient/quit", label: "Quit tobacco", labelKey: "engage.quitTitle", icon: CigaretteOff },
      { href: "/patient/breathe", label: "Breathe easy", labelKey: "engage.breatheTitle", icon: Wind },
      { href: "/patient/mind", label: "Calm mind", labelKey: "engage.mindTitle", icon: Leaf },
      { href: "/patient/sugar", label: "Steady sugar", labelKey: "engage.sgTitle", icon: Droplet },
      { href: "/patient/joints", label: "Easy joints", labelKey: "engage.jtTitle", icon: Bone },
      { href: "/patient/diary", label: "Health diary", icon: NotebookPen },
      { href: "/patient/activity", label: "Activity", labelKey: "activity.title", icon: Footprints, feature: "activity" },
      { href: "/patient/goals", label: "Health goals", icon: Target },
      { href: "/patient/challenges", label: "Health challenges", icon: TrophyIcon },
      { href: "/patient/checkups", label: "Yearly check-ups", icon: CalendarCheckIcon },
      { href: "/patient/checks", label: "Health checks", icon: GaugeIcon },
      { href: "/patient/procedures", label: "My procedures", labelKey: "engage.prTitle", icon: CalendarClock },
      { href: "/patient/exercises", label: "My exercises", labelKey: "engage.exTitle", icon: Dumbbell },
      { href: "/patient/diet", label: "My diet plan", labelKey: "engage.dtTitle", icon: Salad },
      { href: "/patient/events", label: "My events", labelKey: "engage.evTitle", icon: CalendarHeart },
      { href: "/patient/week", label: "Your week", icon: CalendarRange },
      { href: "/patient/emergency", label: "Emergency card", icon: ShieldPlus },
      {
        href: "/patient/lab-tests",
        label: "Lab tests",
        labelKey: "labs.navMyLabs",
        icon: FlaskConical,
        feature: "labs",
      },
      {
        href: "/patient/reminders",
        label: "Wellness reminders",
        labelKey: "labs.navWellness",
        icon: Droplets,
        feature: "wellness",
      },
      {
        href: "/patient/medicines",
        label: "Medicines",
        labelKey: "engage.medicines",
        icon: AlarmClock,
      },
      { href: "/patient/programs", label: "Health programmes", icon: ClipboardList },
      { href: "/patient/referrals", label: "Referrals", icon: Waypoints },
      { href: "/patient/opinions", label: "Second opinion", icon: MessageSquareText },
      {
        href: "/patient/medical-tourism",
        label: "Travel for care",
        labelKey: "tourism.nav",
        icon: Plane,
        feature: "tourism",
      },
      { href: "/patient/points", label: "Care points", icon: Gift },
      { href: "/patient/year", label: "Year in review", icon: Sparkles },
      { href: "/patient/children", label: "Child health", icon: Baby },
      { href: "/patient/pregnancy", label: "Pregnancy", icon: CalendarHeart },
      { href: "/patient/cycle", label: "Period tracker", icon: Droplet },
      { href: "/patient/handouts", label: "Leaflets", icon: BookOpenText },
      {
        href: "/patient/vaccines",
        label: "Vaccines",
        labelKey: "engage.vaccines",
        icon: Syringe,
      },
      {
        href: "/patient/prescriptions",
        label: "Prescriptions",
        labelKey: "engage.prescriptions",
        icon: Pill,
      },
      {
        href: "/patient/invoices",
        label: "Invoices",
        labelKey: "engage.invoices",
        icon: Receipt,
      },
      {
        href: "/patient/family",
        label: "Family",
        labelKey: "engage.family",
        icon: Users,
      },
      { href: "/patient/caregivers", label: "Family care", icon: HeartHandshake },
      {
        href: "/patient/insurance",
        label: "Insurance",
        icon: ShieldCheck,
      },
      {
        href: "/patient/reviews",
        label: "My reviews",
        labelKey: "engage.reviews",
        icon: Heart,
      },
      {
        href: "/patient/questions",
        label: "My questions",
        labelKey: "qa.myQuestions",
        icon: MessageCircleQuestion,
      },
      {
        href: "/patient/waitlist",
        label: "Waitlist",
        labelKey: "engage.waitlist",
        icon: Hourglass,
      },
    ],
  },
  {
    label: "Account",
    labelKey: "engage.menuAccount",
    items: [
      {
        href: "/patient/account",
        label: "Account",
        labelKey: "engage.menuAccount",
        icon: Settings,
      },
      {
        href: "/patient/care-plan",
        label: "My care plan",
        labelKey: "offers.myPlan",
        icon: HeartHandshake,
        feature: "carePlans",
      },
      {
        href: "/patient/refer",
        label: "Refer and earn",
        labelKey: "offers.referTitle",
        icon: Gift,
        feature: "referrals",
      },
      {
        href: "/patient/abha",
        label: "ABHA health ID",
        labelKey: "engage.healthId",
        icon: Fingerprint,
      },
      {
        href: "/patient/privacy",
        label: "Privacy",
        labelKey: "engage.privacy",
        icon: Lock,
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
      {
        href: "/admin/health-concerns",
        label: "Problems & body areas",
        icon: HeartPulse,
      },
      {
        href: "/admin/test-guide",
        label: "Test guide",
        icon: FlaskConical,
      },
      {
        href: "/admin/tips",
        label: "Tips & quizzes",
        icon: Lightbulb,
      },
      {
        href: "/admin/health-alerts",
        label: "Health alerts",
        icon: BellRing,
      },
      {
        href: "/admin/engagement",
        label: "Patient engagement",
        icon: ActivityIcon,
      },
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
      { href: "/admin/travel-partners", label: "Travel partners", icon: Handshake, feature: "tourism" },
      { href: "/admin/travel-report", label: "Medical travel report", icon: ClipboardList, feature: "tourism" },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
      { href: "/admin/tickets", label: "Support tickets", icon: Ticket },
      { href: "/admin/privacy-requests", label: "Privacy requests", icon: ShieldUser },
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
      { href: "/admin/payouts", label: "Payouts", icon: Landmark },
      { href: "/admin/consults", label: "Instant consults", icon: Zap },
      { href: "/admin/care-plans", label: "Care plans", icon: HeartHandshake },
      { href: "/admin/labs", label: "Partner labs", icon: FlaskConical },
      { href: "/admin/reach", label: "Sponsored listings", icon: Megaphone },
      { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
      {
        href: "/admin/subscriptions",
        label: "Subscriptions",
        icon: CreditCard,
      },
      { href: "/admin/jobs", label: "Jobs", icon: Server },
      { href: "/admin/errors", label: "Errors and alerts", icon: Bug },
      { href: "/admin/backups", label: "Backups", icon: DatabaseBackup },
      { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/questions", label: "Health Q&A", icon: MessageCircleQuestion },
      { href: "/admin/articles", label: "Health articles", icon: NotebookPen },
      { href: "/admin/newsletter", label: "Newsletter", icon: Mails },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/admin/cms", label: "CMS Pages", icon: FileText },
      { href: "/admin/demo-data", label: "Demo data", icon: FlaskConical },
      { href: "/admin/settings", label: "Settings", icon: Settings },
      { href: "/admin/account", label: "My account", icon: CircleUserRound },
    ],
  },
];

/** What a doctor's PA or assistant sees in the doctor portal. */
const ASSISTANT_NAV: NavGroup[] = [
  {
    label: "Practice",
    items: [
      { href: "/doctor/appointments", label: "Day queue", labelKey: "portal.dayQueue", icon: CalendarDays },
      { href: "/doctor/patients", label: "Patients", icon: Contact },
      { href: "/doctor/schedule-exceptions", label: "Schedule exceptions", icon: CalendarX2 },
    ],
  },
  {
    label: "Account",
    items: [{ href: "/doctor/account", label: "My account", icon: CircleUserRound }],
  },
];

/** Medical tourism desk. "My account" stays while the desk is switched off. */
const COORDINATOR_NAV: NavGroup[] = [
  {
    label: "Desk",
    labelKey: "tourism.deskNavGroup",
    items: [
      { href: "/coordinator/tourism", label: "Trip cases", labelKey: "tourism.deskNav", icon: Plane, feature: "tourism" },
    ],
  },
  {
    label: "Account",
    labelKey: "engage.menuAccount",
    items: [{ href: "/coordinator/account", label: "Account", labelKey: "engage.menuAccount", icon: CircleUserRound }],
  },
];

/** Travel partners. "Account" stays while medical tourism is switched off. */
const PARTNER_NAV: NavGroup[] = [
  {
    label: "Travel partner",
    labelKey: "tourism.partner.nav",
    items: [
      { href: "/partner/tourism", label: "Requests", labelKey: "tourism.partner.navRequests", icon: Handshake, feature: "tourismPartner" },
      { href: "/partner/tourism/business", label: "My business", labelKey: "tourism.partner.navBusiness", icon: Store, feature: "tourismBusiness" },
    ],
  },
  {
    label: "Account",
    labelKey: "engage.menuAccount",
    items: [{ href: "/partner/account", label: "Account", labelKey: "engage.menuAccount", icon: CircleUserRound }],
  },
];

/** Added to the last group of any other portal for people with a travel business. */
const TOURISM_PARTNER_ITEM: NavItem = {
  href: "/partner/tourism",
  label: "Travel partner",
  labelKey: "tourism.partner.nav",
  icon: Handshake,
};

/** Added to the last group of any other portal for coordinators and Super Admins. */
const TOURISM_DESK_ITEM: NavItem = {
  href: "/coordinator/tourism",
  label: "Trip cases",
  labelKey: "tourism.deskNav",
  icon: Plane,
};

export const AREA_LABEL: Record<NavArea, string> = {
  doctor: "Doctor",
  clinic: "Clinic",
  admin: "Super Admin",
  patient: "Patient",
  coordinator: "Coordinator",
  partner: "Travel partner",
};

/**
 * Nav groups for a portal area. `clinicStaff` hides owner-only clinic
 * destinations (the pages themselves still enforce the role check).
 */
export function navGroupsFor(
  area: NavArea,
  {
    clinicStaff = false,
    features = [],
    assistant = false,
  }: { clinicStaff?: boolean; features?: NavFeature[]; assistant?: boolean } = {},
): NavGroup[] {
  const all =
    area === "doctor"
      ? assistant
        ? ASSISTANT_NAV
        : DOCTOR_NAV
      : area === "clinic"
        ? CLINIC_NAV
        : area === "patient"
          ? PATIENT_NAV
          : area === "coordinator"
            ? COORDINATOR_NAV
            : area === "partner"
              ? PARTNER_NAV
              : ADMIN_NAV;
  let groups = all.map((g) => ({ ...g, items: g.items.filter((i) => !i.feature || features.includes(i.feature)) }));
  if (area === "patient" && features.includes("simple")) {
    const items = groups.flatMap((g) => g.items);
    const first = groups[0]!;
    groups = [
      {
        ...first,
        items: SIMPLE_PATIENT_HREFS.map((href) => items.find((i) => i.href === href)).filter((i): i is NavItem => Boolean(i)),
      },
    ];
  }
  if (area === "partner") return groups.filter((g) => g.items.length > 0);
  if (features.includes("tourismBusiness")) {
    groups = groups.map((g, i) => (i === groups.length - 1 ? { ...g, items: [TOURISM_PARTNER_ITEM, ...g.items] } : g));
  }
  if (area === "coordinator") return groups.filter((g) => g.items.length > 0);
  if (features.includes("tourismDesk")) {
    groups = groups.map((g, i) => (i === groups.length - 1 ? { ...g, items: [TOURISM_DESK_ITEM, ...g.items] } : g));
  }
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
