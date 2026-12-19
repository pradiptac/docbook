import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  BellRing,
  Building2,
  CalendarCheck,
  Check,
  ChevronDown,
  Hospital,
  Link2,
  ListOrdered,
  Palette,
  ShieldCheck,
  Stethoscope,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import { RegisterForm } from "@/app/(auth)/register/register-form";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooterServer } from "@/components/marketing/site-footer-server";
import { getCurrentUserContext } from "@/lib/session";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { cn } from "@/lib/utils";

export type Audience = "doctor" | "clinic";

type Copy = {
  eyebrow: string;
  headline: [string, string, string];
  support: string;
  chips: string[];
  signupTitle: string;
  signupNote: string;
  next: string;
  roleDone: (roles: readonly string[]) => boolean;
  dashboard: string;
  benefitsTitle: string;
  benefits: Array<{ icon: LucideIcon; title: string; body: string }>;
  previewTitle: string;
  previewBody: string;
  steps: Array<{ title: string; body: string }>;
  needs: string[];
  faq: Array<{ q: string; a: string }>;
  cross: { text: string; label: string; href: string };
};

const COPY: Record<Audience, Copy> = {
  doctor: {
    eyebrow: "For doctors",
    headline: ["Fill your calendar, ", "not your phone line", "."],
    support:
      "Patients find you, see your live slots and book in a minute. You get a verified profile, your own page address and reminders that cut no-shows.",
    chips: ["Free plan", "Verified badge", "In clinic and video"],
    signupTitle: "Create your doctor account",
    signupNote: "About 10 minutes. Booking opens after verification.",
    next: "/register/doctor",
    roleDone: (r) => r.includes("DOCTOR"),
    dashboard: "/doctor",
    benefitsTitle: "Built around a doctor's day",
    benefits: [
      { icon: CalendarCheck, title: "Live online booking", body: "Patients pick from your real schedule: no double bookings, no back-and-forth calls." },
      { icon: Link2, title: "Your own page address", body: "A short link like /doctor/dr-asha-rao for WhatsApp, Google and your clinic board." },
      { icon: Video, title: "Video consultations", body: "See follow-ups and patients far away by video, from the same calendar." },
      { icon: BellRing, title: "Reminders that cut no-shows", body: "Confirmations and reminders go out on their own, so more patients turn up." },
      { icon: Building2, title: "Consult at several clinics", body: "Link the clinics where you sit. Both sides approve, and patients see every place you consult." },
      { icon: ShieldCheck, title: "A profile patients trust", body: "We check your registration before you go live, and your page shows the verified badge." },
    ],
    previewTitle: "Your booking page, ready to share",
    previewBody: "Patients see your qualifications, fees, places you consult and open slots for the next two weeks. One tap books.",
    steps: [
      { title: "Create your account", body: "Name, email and a password. Nothing else yet." },
      { title: "Build your profile", body: "Qualifications, registration number, practice address and fees." },
      { title: "Set your hours", body: "Weekly availability and slot length. Block days off any time." },
      { title: "Get verified, go live", body: "Upload your documents. Once approved, share your page and take bookings." },
    ],
    needs: [
      "Medical council registration number and year",
      "Degree, college and year of graduation",
      "Practice address and a contact number",
      "Consultation fee and usual hours",
      "A clear profile photo (optional)",
    ],
    faq: [
      { q: "Is it really free?", a: "Yes. You can build your profile, get verified and take bookings on the free plan. Paid plans add more as your practice grows." },
      { q: "How does verification work?", a: "Our team checks your registration and documents. You can finish your profile and set your hours meanwhile, and you'll see the status in your dashboard." },
      { q: "I already consult at a clinic. Can I still join?", a: "Yes. Join as a doctor, then send a link request to the clinic from your dashboard. Once they accept, you appear on their page too." },
      { q: "Can I choose my page address?", a: "Yes. Pick a short address in Settings. If you change it later, old links still lead to your page." },
      { q: "How do patients pay?", a: "Online when online payments are switched on, or at the clinic. You set your consultation and follow-up fees." },
    ],
    cross: { text: "Running a clinic or hospital?", label: "See what clinics get", href: "/for-clinics" },
  },
  clinic: {
    eyebrow: "For clinics and hospitals",
    headline: ["One calm system for ", "every doctor and branch", "."],
    support:
      "Bring your doctors, branches and front desk together. Patients book online, the OPD queue keeps moving, and you see how each day is going.",
    chips: ["Free plan", "Several branches", "Staff roles"],
    signupTitle: "Register your clinic",
    signupNote: "Create the owner account first, then add your clinic and branches.",
    next: "/register/clinic",
    roleDone: (r) => r.includes("CLINIC_OWNER"),
    dashboard: "/clinic",
    benefitsTitle: "Everything the front desk and the owner need",
    benefits: [
      { icon: Hospital, title: "Every branch on one page", body: "Patients see your doctors, timings and locations, and book the right branch." },
      { icon: Users, title: "Doctors and staff together", body: "Invite doctors and front-desk staff, each with the access their role needs." },
      { icon: ListOrdered, title: "OPD queue and counters", body: "Tokens and counters keep the waiting room moving, with less shouting of names." },
      { icon: BarChart3, title: "Reports you can act on", body: "Bookings, revenue and no-shows by doctor and by branch." },
      { icon: BellRing, title: "Automatic reminders", body: "Confirmations and reminders go out for you, so fewer slots go empty." },
      { icon: Palette, title: "Your brand, your link", body: "Your logo on your page, a short address you choose and ready-made promo images." },
    ],
    previewTitle: "Today's clinic at a glance",
    previewBody: "See bookings, check-ins and the live queue for every doctor, then drill into reports when you have a minute.",
    steps: [
      { title: "Create the owner account", body: "The person who manages the clinic signs up first." },
      { title: "Add your clinic", body: "Name, contact details and each branch with address and timings." },
      { title: "Upload documents", body: "Trade licence or registration, GST if you have it, logo and a clinic photo." },
      { title: "Invite doctors, go live", body: "Link your doctors and staff. Once approved, patients can book." },
    ],
    needs: [
      "Clinic registration or trade licence",
      "GST certificate (if registered)",
      "Branch addresses, phone numbers and timings",
      "Your logo and a clinic photo",
      "Email addresses of doctors and staff to invite",
    ],
    faq: [
      { q: "Is there a free plan?", a: "Yes. Start free and upgrade when you need more doctors, branches or features." },
      { q: "Our doctors already have profiles here. Can we link them?", a: "Yes. Send a link request from your dashboard. When the doctor accepts, they appear on your clinic page." },
      { q: "Can we manage several branches?", a: "Yes. Add each branch with its own address, timings and doctors." },
      { q: "Who can see patient details?", a: "Only people you add to your clinic team, and each gets a role that limits what they can do." },
      { q: "Can we choose our page address?", a: "Yes. Pick a short address in Settings. Old links keep working if you change it later." },
    ],
    cross: { text: "Are you an individual doctor?", label: "See the doctor page", href: "/for-doctors" },
  },
};

const TONE: Record<Audience, { soft: string; ink: string; ring: string; glow: string; accent: string; hero: string }> = {
  doctor: {
    soft: "bg-[#E4F4EF]",
    ink: "text-[#0f5d55]",
    ring: "ring-[#0f766e]/15",
    glow: "bg-[radial-gradient(closest-side,rgb(158_230_211/0.55),transparent)]",
    accent: "text-[#0f766e]",
    hero: "bg-[linear-gradient(160deg,#eef8f5,#f6f7f8_55%)]",
  },
  clinic: {
    soft: "bg-[#E6F0FB]",
    ink: "text-[#1d4f86]",
    ring: "ring-[#1d4f86]/15",
    glow: "bg-[radial-gradient(closest-side,rgb(147_197_253/0.5),transparent)]",
    accent: "text-[#1d5fa8]",
    hero: "bg-[linear-gradient(160deg,#edf3fb,#f6f7f8_55%)]",
  },
};

// ── Sign-up card ────────────────────────────────────────────────────────

async function SignupCard({ audience }: { audience: Audience }) {
  const c = COPY[audience];
  const [ctx, branding] = await Promise.all([getCurrentUserContext(), loadPlatformBranding()]);
  if (ctx) {
    const done = c.roleDone(ctx.roles);
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{ctx.me.user.email}</span>
        </p>
        <Link href={done ? c.dashboard : c.next} className="uv-btn-primary inline-flex min-h-12 items-center justify-center gap-2">
          {done ? "Go to your dashboard" : audience === "doctor" ? "Continue to your doctor profile" : "Continue to clinic setup"}
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <RegisterForm nextPath={c.next} note={`${c.signupNote} Free on ${branding.platformName}.`} />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(c.next)}`} className="font-semibold text-foreground underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

// ── Product previews (pure markup, calm and friendly) ───────────────────

function DoctorPreview() {
  const slots = ["09:30", "10:00", "10:45", "11:15", "12:00", "16:30"];
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="rounded-3xl bg-white p-5 shadow-[0_30px_60px_-30px_rgb(15_42_40/0.35)] ring-1 ring-black/5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-14 items-center justify-center rounded-full bg-[#E4F4EF] text-lg font-semibold text-[#0f5d55]">AR</span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold text-[#10302d]">
              Dr. Asha Rao <BadgeCheck aria-hidden className="size-4 text-[#0f766e]" />
            </p>
            <p className="text-sm text-slate-500">General Physician · 12 years</p>
          </div>
        </div>
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#f2f5f4] px-3 py-1 text-xs text-slate-600">
          <Link2 aria-hidden className="size-3.5" /> /doctor/dr-asha-rao
        </p>
        <div className="mt-5 flex gap-2 text-sm">
          <span className="rounded-full bg-[#0f766e] px-3 py-1 font-medium text-white">Today</span>
          <span className="rounded-full px-3 py-1 text-slate-500 ring-1 ring-black/10">Tomorrow</span>
          <span className="rounded-full px-3 py-1 text-slate-500 ring-1 ring-black/10">Fri</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {slots.map((s) => (
            <span
              key={s}
              className={cn(
                "rounded-xl py-2 text-center text-sm font-medium",
                s === "11:15" ? "bg-[#0f766e] text-white shadow-sm" : "bg-[#f2f7f6] text-[#0f5d55]",
              )}
            >
              {s}
            </span>
          ))}
        </div>
        <span className="mt-5 flex h-11 items-center justify-center rounded-full bg-[#10302d] text-sm font-semibold text-white">Book 11:15</span>
      </div>
      <div className="absolute -right-3 -top-5 hidden rotate-2 items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-black/5 motion-safe:animate-[db-ill-float_6s_ease-in-out_infinite] sm:flex">
        <span className="size-2 rounded-full bg-emerald-500" /> New booking · 11:15
      </div>
      <div className="absolute -bottom-5 -left-4 hidden -rotate-2 items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-black/5 sm:flex">
        <BellRing aria-hidden className="size-4 text-[#0f766e]" /> Reminder sent
      </div>
    </div>
  );
}

function ClinicPreview() {
  const queue = [
    { token: 14, who: "Dr. Mehta · Room 2", state: "In consult", live: true },
    { token: 15, who: "Dr. Mehta · Room 2", state: "Waiting" },
    { token: 9, who: "Dr. Iyer · Room 4", state: "In consult", live: true },
    { token: 10, who: "Dr. Iyer · Room 4", state: "Waiting" },
  ];
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="rounded-3xl bg-white p-5 shadow-[0_30px_60px_-30px_rgb(20_40_80/0.35)] ring-1 ring-black/5 sm:p-6">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-[#10243d]">Sunrise Clinic · Today</p>
          <span className="rounded-full bg-[#E6F0FB] px-2.5 py-0.5 text-xs font-medium text-[#1d4f86]">2 branches</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            ["Bookings", "42"],
            ["Checked in", "18"],
            ["No-shows", "2"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-[#f3f7fc] p-3">
              <p className="text-xl font-semibold text-[#10243d]">{v}</p>
              <p className="text-xs text-slate-500">{k}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">OPD queue</p>
        <ul className="mt-2 flex flex-col gap-2">
          {queue.map((q) => (
            <li key={`${q.token}-${q.who}`} className="flex items-center gap-3 rounded-xl bg-[#f8fafc] px-3 py-2 text-sm ring-1 ring-black/[.04]">
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-white font-semibold text-[#1d4f86] ring-1 ring-black/5">{q.token}</span>
              <span className="flex-1 text-slate-600">{q.who}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", q.live ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>{q.state}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="absolute -right-3 -top-5 hidden rotate-2 items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-black/5 motion-safe:animate-[db-ill-float_6s_ease-in-out_infinite] sm:flex">
        <Users aria-hidden className="size-4 text-[#1d5fa8]" /> 6 doctors on duty
      </div>
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────

function SectionTitle({ eyebrow, title, className }: { eyebrow?: string; title: string; className?: string }) {
  return (
    <div className={cn("mb-8 flex flex-col gap-2", className)}>
      {eyebrow ? <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">{eyebrow}</p> : null}
      <h2 className="max-w-2xl text-2xl font-semibold tracking-[-0.02em] text-balance text-[#10302d] sm:text-[32px] sm:leading-tight">{title}</h2>
    </div>
  );
}

export function ProviderLanding({ audience }: { audience: Audience }) {
  const c = COPY[audience];
  const tone = TONE[audience];
  const HeroIcon = audience === "doctor" ? Stethoscope : Hospital;
  const signupFallback: ReactNode = <div className="db-shimmer h-72 rounded-2xl" aria-hidden />;
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#F6F7F8]">
      <SiteHeader />
      <main className="flex flex-1 flex-col">
        {/* Hero with the sign-up form beside the pitch */}
        <section className={cn("relative isolate overflow-hidden px-4 pb-16 pt-10 sm:px-6 sm:pt-16", tone.hero)}>
          <div aria-hidden className={cn("pointer-events-none absolute -right-40 -top-40 -z-10 size-[36rem] rounded-full blur-2xl", tone.glow)} />
          <div className="mx-auto grid w-full max-w-6xl items-start gap-10 lg:grid-cols-[1.1fr_minmax(0,420px)] lg:gap-14">
            <div className="uv-fade-up flex flex-col gap-5 pt-2 lg:pt-8">
              <span className={cn("inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em]", tone.soft, tone.ink)}>
                <HeroIcon aria-hidden className="size-3.5" /> {c.eyebrow}
              </span>
              <h1 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance text-[#10302d] sm:text-5xl lg:text-[56px]">
                {c.headline[0]}
                <span className={tone.accent}>{c.headline[1]}</span>
                {c.headline[2]}
              </h1>
              <p className="max-w-xl text-lg text-pretty text-slate-600">{c.support}</p>
              <ul className="flex flex-wrap gap-2">
                {c.chips.map((chip) => (
                  <li key={chip} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm text-slate-700 ring-1 ring-black/[.06]">
                    <Check aria-hidden className={cn("size-3.5", tone.accent)} strokeWidth={2.5} />
                    {chip}
                  </li>
                ))}
              </ul>
              <p className="text-sm text-slate-500">
                {c.cross.text}{" "}
                <Link href={c.cross.href} className={cn("font-semibold underline-offset-4 hover:underline", tone.accent)}>
                  {c.cross.label}
                </Link>
              </p>
            </div>
            <div id="signup" className="uv-fade-up-delay scroll-mt-20 rounded-3xl bg-white p-6 shadow-[0_24px_60px_-32px_rgb(15_42_40/0.35)] ring-1 ring-black/5 sm:p-8">
              <h2 className="mb-1 text-xl font-semibold tracking-[-0.01em] text-[#10302d]">{c.signupTitle}</h2>
              <p className="mb-5 text-sm text-slate-500">Free to start. No card needed.</p>
              <Suspense fallback={signupFallback}>
                <SignupCard audience={audience} />
              </Suspense>
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="bg-white px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto w-full max-w-6xl">
            <SectionTitle eyebrow={c.eyebrow} title={c.benefitsTitle} />
            <ul className="db-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {c.benefits.map(({ icon: Icon, title, body }, i) => (
                <li
                  key={title}
                  style={{ ["--i" as string]: i }}
                  className="group flex flex-col gap-3 rounded-2xl bg-[#F8FAF9] p-6 ring-1 ring-black/[.04] transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_18px_40px_-22px_rgb(15_42_40/0.35)] motion-reduce:hover:translate-y-0"
                >
                  <span className={cn("inline-flex size-11 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:-rotate-6", tone.soft, tone.ink)}>
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <h3 className="text-lg font-semibold tracking-[-0.01em] text-[#10302d]">{title}</h3>
                  <p className="text-[15px] leading-relaxed text-slate-600">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Product preview */}
        <section className="px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <SectionTitle title={c.previewTitle} className="mb-0" />
              <p className="max-w-lg text-lg text-slate-600">{c.previewBody}</p>
              <Link href="#signup" className={cn("inline-flex w-fit items-center gap-1.5 font-semibold underline-offset-4 hover:underline", tone.accent)}>
                Get started <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
            {audience === "doctor" ? <DoctorPreview /> : <ClinicPreview />}
          </div>
        </section>

        {/* Steps and checklist */}
        <section className="bg-white px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto grid w-full max-w-6xl gap-12 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <SectionTitle eyebrow="How it works" title="Live in four steps" />
              <ol className="relative flex flex-col gap-6 border-l border-dashed border-black/10 pl-8">
                {c.steps.map((step, i) => (
                  <li key={step.title} className="relative">
                    <span className={cn("absolute -left-[3.05rem] top-0 inline-flex size-9 items-center justify-center rounded-full text-sm font-semibold ring-4 ring-white", tone.soft, tone.ink)}>
                      {i + 1}
                    </span>
                    <h3 className="text-lg font-semibold text-[#10302d]">{step.title}</h3>
                    <p className="mt-1 text-[15px] text-slate-600">{step.body}</p>
                  </li>
                ))}
              </ol>
            </div>
            <aside className={cn("h-fit rounded-3xl p-6 ring-1 sm:p-8", tone.soft, tone.ring)}>
              <h3 className="text-lg font-semibold text-[#10302d]">Keep these handy</h3>
              <p className="mt-1 text-sm text-slate-600">You can save and come back at any step.</p>
              <ul className="mt-5 flex flex-col gap-3">
                {c.needs.map((n) => (
                  <li key={n} className="flex items-start gap-2.5 text-[15px] text-slate-700">
                    <span className={cn("mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-white", tone.accent)}>
                      <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
                    </span>
                    {n}
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        {/* FAQ */}
        <section className="px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto w-full max-w-3xl">
            <SectionTitle eyebrow="Questions" title="Good to know" />
            <div className="flex flex-col gap-3">
              {c.faq.map((f) => (
                <details key={f.q} className="group rounded-2xl bg-white px-5 py-4 ring-1 ring-black/[.06] open:shadow-sm">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[#10302d] [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <ChevronDown aria-hidden className="size-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing band */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="relative isolate mx-auto flex w-full max-w-6xl flex-col items-center gap-5 overflow-hidden rounded-[2rem] bg-[linear-gradient(135deg,#0f3f3c,#12555a_55%,#1b4f73)] px-6 py-14 text-center">
            <div aria-hidden className="cms-care-pattern absolute inset-0 -z-10 opacity-[.12] invert" />
            <h2 className="max-w-xl text-[28px] font-semibold leading-tight tracking-[-0.025em] text-white sm:text-4xl">
              {audience === "doctor" ? "Your next patient is looking for you" : "Give patients an easier way in"}
            </h2>
            <p className="max-w-lg text-white/75">Start on the free plan today. It takes a few minutes, and you can save as you go.</p>
            <Link href="#signup" className="db-press inline-flex h-12 items-center gap-2 rounded-full bg-[#9ee6d3] px-6 font-semibold text-[#0b2f2c] hover:brightness-105">
              {c.signupTitle} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooterServer />
    </div>
  );
}

export const PROVIDER_META: Record<Audience, { title: string; description: string }> = {
  doctor: {
    title: "For doctors: online booking, your own page and fewer no-shows",
    description: COPY.doctor.support,
  },
  clinic: {
    title: "For clinics and hospitals: booking, OPD queue and reports",
    description: COPY.clinic.support,
  },
};
