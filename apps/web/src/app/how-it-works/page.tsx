import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import type { ComponentType } from "react";
import {
  BadgeCheck,
  BellRing,
  Building2,
  CalendarCheck,
  ClipboardList,
  FileHeart,
  LayoutDashboard,
  ListChecks,
  MessageSquareHeart,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Timer,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { loadPlatformBranding } from "@/lib/platform-branding";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type Step = { icon: Icon; title: string; body: string };

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const branding = await loadPlatformBranding();
  const title = `How ${branding.platformName} works`;
  const description = `How patients book, how doctors and clinics run their practice, and how search ranking works on ${branding.platformName}.`;
  return {
    title,
    description,
    alternates: { canonical: "/how-it-works" },
    openGraph: { title, description, type: "website", url: "/how-it-works" },
  };
}

const PATIENT: Step[] = [
  {
    icon: Search,
    title: "Find the right doctor",
    body: "Search by speciality, doctor name, city or PIN code, or simply describe the problem in English, Hindi or Hinglish.",
  },
  {
    icon: CalendarCheck,
    title: "Pick a time that suits you",
    body: "See real open slots, in clinic or by video. Join a waitlist if the day is full.",
  },
  {
    icon: Wallet,
    title: "Book in a minute",
    body: "Pay online or at the clinic, as the doctor chooses. The cancellation and refund rules are shown before you confirm.",
  },
  {
    icon: BellRing,
    title: "Get reminders and your queue token",
    body: "Reminders by SMS, WhatsApp or the app, plus your live place in the OPD queue on the day.",
  },
  {
    icon: FileHeart,
    title: "Keep everything after the visit",
    body: "Prescriptions, records and medicine reminders stay in your account, for you and your family.",
  },
];

const DOCTOR: Step[] = [
  {
    icon: UserRound,
    title: "Create a free profile",
    body: "Your own address, photo, specialities, fees, languages, education and the questions patients often ask.",
  },
  {
    icon: ShieldCheck,
    title: "Get verified",
    body: "We check your registration and documents before your profile appears in search.",
  },
  {
    icon: ClipboardList,
    title: "Set hours and visit rules",
    body: "Weekly hours, breaks, time off, video consults and your own cancellation policy.",
  },
  {
    icon: Stethoscope,
    title: "Consult and follow up",
    body: "Digital prescriptions with templates, visit notes, follow-up reminders and after-visit messages.",
  },
];

const CLINIC: Step[] = [
  {
    icon: Building2,
    title: "Register the clinic",
    body: "Add branches, departments and the doctors who practise with you, each with their own schedule.",
  },
  {
    icon: Users,
    title: "Bring in your team",
    body: "Front-desk and staff roles, a duty roster and OPD counters with a live token board.",
  },
  {
    icon: LayoutDashboard,
    title: "Run the day from one screen",
    body: "Walk-ins and online bookings in one queue, with lab orders and stock alongside.",
  },
  {
    icon: ListChecks,
    title: "See how it's going",
    body: "Reports on bookings, revenue and no-shows across every branch.",
  },
];

const RANKING: Array<Step & { tone: "brand" | "info" }> = [
  {
    icon: Search,
    title: "Relevance",
    body: "First we match what you asked for: the speciality, the problem you described, a doctor's name and the city or PIN code.",
    tone: "brand",
  },
  {
    icon: BadgeCheck,
    title: "Verification",
    body: "Only verified doctors and clinics appear. Profiles still under review, suspended or used for testing are never listed or counted.",
    tone: "brand",
  },
  {
    icon: Star,
    title: "Ratings",
    body: "Ratings come only from patients after a completed visit, and every review is moderated. You can sort by highest rated.",
    tone: "brand",
  },
  {
    icon: Timer,
    title: "Availability",
    body: "Filter by today, tomorrow or this week, or sort by the earliest open slot.",
    tone: "brand",
  },
  {
    icon: Sparkles,
    title: "Featured listings are labelled",
    body: "A doctor can pay to be shown higher. Those cards always carry a “Featured” label. Payment never changes a rating, a review or who is allowed to be listed.",
    tone: "info",
  },
];

function Journey({ id, title, lead, steps }: { id: string; title: string; lead: string; steps: Step[] }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 rounded-3xl border border-border bg-card p-5 sm:p-7">
      <h2 id={`${id}-title`} className="font-sans text-xl font-semibold tracking-[-0.01em] text-foreground sm:text-2xl">
        {title}
      </h2>
      <p className="mt-1 max-w-2xl text-[15px] text-muted-foreground">{lead}</p>
      <ol className="db-stagger mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((s, i) => (
          <li
            key={s.title}
            style={{ ["--i" as string]: i }}
            className="relative flex gap-3 rounded-2xl bg-muted/50 p-4"
          >
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
              <s.icon className="size-5" aria-hidden />
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-[15px] font-semibold text-foreground">
                <span className="mr-1.5 text-xs font-semibold text-brand tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default async function HowItWorksPage() {
  await connection();
  const branding = await loadPlatformBranding();
  const name = branding.platformName;
  const jumps = [
    { href: "#patients", label: "For patients" },
    { href: "#doctors", label: "For doctors" },
    { href: "#clinics", label: "For clinics" },
    { href: "#ranking", label: "How ranking works" },
  ];

  return (
    <PublicPage>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "How it works", path: "/how-it-works" },
        ]}
      />
      <DiscoveryHero motion="calendarBook"
        eyebrow={
          <>
            <MessageSquareHeart className="size-3.5" aria-hidden />
            How it works
          </>
        }
        title={`How ${name} works`}
        subtitle={`${name} connects patients with verified doctors and clinics. Booking is free for patients. Here is what happens at each step, and how we decide the order of search results.`}
      >
        <nav aria-label="On this page" className="flex flex-wrap gap-2">
          {jumps.map((j) => (
            <a
              key={j.href}
              href={j.href}
              className="inline-flex h-9 items-center rounded-full border border-border bg-background px-3.5 text-sm font-medium text-foreground hover:border-brand/40 hover:text-brand"
            >
              {j.label}
            </a>
          ))}
        </nav>
      </DiscoveryHero>

      <Journey
        id="patients"
        title="For patients"
        lead="From the first search to the medicines after your visit, in one place."
        steps={PATIENT}
      />
      <Journey
        id="doctors"
        title="For doctors"
        lead="A verified public profile and a calendar that fills itself, without extra staff."
        steps={DOCTOR}
      />
      <Journey
        id="clinics"
        title="For clinics and hospitals"
        lead="Every doctor, branch and front desk on one calm system."
        steps={CLINIC}
      />

      <section
        id="ranking"
        aria-labelledby="ranking-title"
        className="scroll-mt-24 rounded-3xl border border-border bg-card p-5 sm:p-7"
      >
        <h2 id="ranking-title" className="font-sans text-xl font-semibold tracking-[-0.01em] text-foreground sm:text-2xl">
          How search ranking works
        </h2>
        <p className="mt-1 max-w-2xl text-[15px] text-muted-foreground">
          Results start in &ldquo;Recommended&rdquo; order. You can switch to highest rated, earliest available or
          lowest fee at any time.
        </p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {RANKING.map((r) => (
            <li
              key={r.title}
              className={`flex gap-3 rounded-2xl p-4 ${r.tone === "info" ? "bg-info-soft sm:col-span-2" : "bg-muted/50"}`}
            >
              <span
                className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${
                  r.tone === "info" ? "bg-card text-info" : "bg-brand-soft text-brand-ink"
                }`}
              >
                <r.icon className="size-5" aria-hidden />
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-[15px] font-semibold text-foreground">{r.title}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">{r.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col items-start gap-3 rounded-3xl bg-brand-soft p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <p className="text-lg font-semibold text-brand-ink">Ready when you are</p>
          <p className="text-sm text-foreground/75">Find a doctor now, or bring your practice to {name}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/find-by-problem" className="uv-btn-primary inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold">
            Find a doctor
          </Link>
          <Link href="/for-doctors" className="uv-btn-secondary inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold">
            For doctors
          </Link>
          <Link href="/for-clinics" className="uv-btn-secondary inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold">
            For clinics
          </Link>
        </div>
      </div>
    </PublicPage>
  );
}
