import type { CSSProperties, ReactNode } from "react";
import {
  BadgeCheck,
  BellRing,
  CalendarCheck,
  Check,
  Clock,
  Hospital,
  ListOrdered,
  LockKeyhole,
  Stethoscope,
  Users,
} from "lucide-react";
import Link from "next/link";
import type { JoinTheme, JoinVisual } from "@docbook/business-logic";
import { MedicalArt } from "@/components/illustrations/medical-art";
import { MedicalMotion } from "@/components/illustrations/medical-motion";
import { cn } from "@/lib/utils";

/** Colours for each CMS theme, exposed as CSS variables (--jt-*) on the page root. */
export const JOIN_THEMES: Record<JoinTheme, { soft: string; ink: string; accent: string; ring: string; glow: string; hero: string }> = {
  teal: {
    soft: "#E4F4EF",
    ink: "#0f5d55",
    accent: "#0f766e",
    ring: "rgb(15 118 110 / 0.16)",
    glow: "#9ee6d3",
    hero: "linear-gradient(160deg,#e6f6f0 0%,#f1f8f5 42%,#f6f7f8 100%)",
  },
  blue: {
    soft: "#E6F0FB",
    ink: "#1d4f86",
    accent: "#1d5fa8",
    ring: "rgb(29 95 168 / 0.16)",
    glow: "#b9d6f6",
    hero: "linear-gradient(160deg,#e7f0fb 0%,#f0f5fb 42%,#f6f7f8 100%)",
  },
  lavender: {
    soft: "#EEEAFB",
    ink: "#47388a",
    accent: "#6a52c9",
    ring: "rgb(106 82 201 / 0.16)",
    glow: "#d7cdf8",
    hero: "linear-gradient(160deg,#efebfb 0%,#f4f2fa 42%,#f6f7f8 100%)",
  },
  peach: {
    soft: "#FDEDE6",
    ink: "#8a3d24",
    accent: "#bf552e",
    ring: "rgb(191 85 46 / 0.16)",
    glow: "#f8cdb9",
    hero: "linear-gradient(160deg,#fdeee7 0%,#fbf4f1 42%,#f6f7f8 100%)",
  },
};

export function themeVars(theme: JoinTheme): CSSProperties {
  const t = JOIN_THEMES[theme];
  return {
    ["--jt-soft" as string]: t.soft,
    ["--jt-ink" as string]: t.ink,
    ["--jt-accent" as string]: t.accent,
    ["--jt-ring" as string]: t.ring,
    ["--jt-glow" as string]: t.glow,
  };
}

/** Light, fixed chip colours: the hero is always drawn on a light background. */
const CHIP_HUES = [
  { bg: "#E3F5EC", fg: "#17694a" },
  { bg: "#E3F0FB", fg: "#1f5f99" },
  { bg: "#EEEAFB", fg: "#5a45ad" },
  { bg: "#FDEBE3", fg: "#a24a2a" },
  { bg: "#FDF3DC", fg: "#86580b" },
];

export type HeroContent = {
  audience: "doctor" | "clinic";
  theme: JoinTheme;
  visual: JoinVisual;
  eyebrow: string;
  headline: Array<{ text: string; accent: boolean }>;
  support: string;
  chips: string[];
  stats: Array<{ value: string; label: string }>;
  cross: { text: string; label: string; href: string };
  signupTitle: string;
};

/** Drawn light on every site theme (data-theme on the section), so the sign-up form keeps light tokens. */
export function ProviderHero({ c, signup }: { c: HeroContent; signup: ReactNode }) {
  const t = JOIN_THEMES[c.theme];
  const EyebrowIcon = c.audience === "doctor" ? Stethoscope : Hospital;
  return (
    <section
      data-theme="docbook-teal"
      className="relative isolate overflow-hidden px-4 pb-16 pt-10 text-[#10302d] sm:px-6 sm:pt-14 lg:pb-20"
      style={{ background: t.hero }}
    >
      <div
        aria-hidden
        className="cms-care-pattern absolute inset-0 -z-10 opacity-[.08] [mask-image:radial-gradient(55%_60%_at_85%_10%,black,transparent)]"
      />
      <div className="mx-auto grid w-full max-w-6xl items-start gap-10 lg:grid-cols-[1.1fr_minmax(0,440px)] lg:gap-14">
        <div className="uv-fade-up flex flex-col gap-6 lg:pt-6">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/80 py-1 pl-1 pr-3 text-xs font-medium text-[var(--jt-ink)] ring-1 ring-[var(--jt-ring)]">
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--jt-soft)]">
              <EyebrowIcon aria-hidden className="size-3.5" />
            </span>
            {c.eyebrow}
          </span>

          <h1 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance text-[#10302d] sm:text-5xl lg:text-[56px]">
            {c.headline.map((p, i) =>
              p.accent ? (
                <span key={i} className="relative whitespace-nowrap text-[var(--jt-accent)] max-sm:whitespace-normal">
                  {p.text}
                  <svg
                    aria-hidden
                    viewBox="0 0 300 12"
                    preserveAspectRatio="none"
                    className="absolute -bottom-1.5 left-0 -z-10 h-3 w-full text-[var(--jt-glow)] sm:-bottom-2 sm:h-4"
                  >
                    <path d="M2 8c60-6 140-7 296-3" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
                  </svg>
                </span>
              ) : (
                <span key={i}>{p.text}</span>
              ),
            )}
          </h1>

          <p className="max-w-xl text-lg leading-relaxed text-pretty text-slate-600">{c.support}</p>

          {c.chips.length ? (
            <ul className="flex flex-wrap gap-2">
              {c.chips.map((chip, i) => {
                const h = CHIP_HUES[i % CHIP_HUES.length]!;
                return (
                  <li
                    key={chip}
                    className="inline-flex items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-sm font-medium"
                    style={{ background: h.bg, color: h.fg }}
                  >
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-white/80">
                      <Check aria-hidden className="size-3" strokeWidth={3} />
                    </span>
                    {chip}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {c.stats.length ? (
            <dl className={cn("grid max-w-xl gap-3", c.stats.length === 1 ? "grid-cols-1" : c.stats.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
              {c.stats.map((s) => (
                <div key={s.label} className="flex flex-col gap-0.5 rounded-2xl bg-white/85 px-4 py-3 ring-1 ring-black/[.05]">
                  <dt className="order-2 text-[13px] leading-5 text-slate-500">{s.label}</dt>
                  <dd className="order-1 text-2xl font-semibold tracking-[-0.02em] text-[var(--jt-accent)] tabular-nums">{s.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          <p className="text-sm text-slate-500">
            {c.cross.text}{" "}
            <Link href={c.cross.href} className="font-semibold text-[var(--jt-accent)] underline-offset-4 hover:underline">
              {c.cross.label}
            </Link>
          </p>
        </div>

        <div className="uv-fade-up-delay flex flex-col gap-4">
          <div
            id="signup"
            className="relative scroll-mt-20 overflow-hidden rounded-3xl bg-white p-6 shadow-[0_28px_70px_-36px_rgb(15_42_40/0.45)] ring-1 ring-black/5 sm:p-8"
          >
            <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[var(--jt-accent)]" />
            <div className="mb-5 flex items-start gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--jt-soft)] text-[var(--jt-ink)]">
                <EyebrowIcon aria-hidden className="size-5" />
              </span>
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.01em] text-[#10302d]">{c.signupTitle}</h2>
                <p className="text-sm text-slate-500">Free to start. No card needed.</p>
              </div>
            </div>
            {signup}
          </div>
          <ul className="grid gap-2 px-1 text-[13px] text-slate-600 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {[
              { icon: BadgeCheck, text: c.audience === "doctor" ? "Every profile is checked" : "Every clinic is checked", tone: "#17694a" },
              { icon: LockKeyhole, text: "Your details stay private", tone: "#1f5f99" },
              { icon: Clock, text: "Save and come back any time", tone: "#86580b" },
            ].map(({ icon: Icon, text, tone }) => (
              <li key={text} className="flex items-center gap-2">
                <Icon aria-hidden className="size-4 shrink-0" style={{ color: tone }} />
                {text}
              </li>
            ))}
          </ul>
          <HeroVisual audience={c.audience} visual={c.visual} />
        </div>
      </div>
    </section>
  );
}

function HeroVisual({ audience, visual }: { audience: "doctor" | "clinic"; visual: JoinVisual }) {
  if (visual === "none") return null;
  if (visual === "art") {
    return <MedicalArt name={audience === "doctor" ? "doctor" : "clinic"} className="mx-auto mt-2 hidden max-w-[16rem] lg:block" />;
  }
  if (visual === "motion") {
    return (
      <div className="mx-auto mt-2 hidden max-w-[16rem] lg:block">
        <MedicalMotion name={audience === "doctor" ? "calendarBook" : "heartbeat"} />
      </div>
    );
  }
  return audience === "doctor" ? <DoctorMini /> : <ClinicMini />;
}

function Note({ icon, tone, title, body, className }: { icon: ReactNode; tone: { bg: string; fg: string }; title: string; body: string; className?: string }) {
  return (
    <div
      className={cn(
        "absolute flex items-center gap-2.5 rounded-2xl bg-white py-2.5 pl-2.5 pr-4 shadow-[0_16px_36px_-20px_rgb(15_42_40/0.45)] ring-1 ring-black/5",
        className,
      )}
    >
      <span className="inline-flex size-8 items-center justify-center rounded-xl" style={{ background: tone.bg, color: tone.fg }}>
        {icon}
      </span>
      <span className="flex flex-col">
        <span className="text-[13px] font-semibold leading-4 text-[#10302d]">{title}</span>
        <span className="text-xs leading-4 text-slate-500">{body}</span>
      </span>
    </div>
  );
}

/** A slice of a doctor's booking page with two live notes around it. */
function DoctorMini() {
  const slots = ["10:00", "10:45", "11:15", "12:00"];
  return (
    <div aria-hidden className="relative mt-4 hidden h-[236px] w-full lg:block">
      <div className="absolute left-2 top-5 w-[18rem] rounded-3xl bg-white p-5 shadow-[0_24px_50px_-30px_rgb(15_42_40/0.4)] ring-1 ring-black/5">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--jt-soft)] text-sm font-semibold text-[var(--jt-ink)]">AR</span>
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-sm font-semibold text-[#10302d]">
              Dr. Asha Rao <BadgeCheck className="size-3.5 text-[var(--jt-accent)]" />
            </p>
            <p className="text-xs text-slate-500">General Physician</p>
          </div>
        </div>
        <p className="mt-4 text-xs font-medium text-slate-500">Today</p>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {slots.map((s) => (
            <span
              key={s}
              className={cn(
                "rounded-lg py-1.5 text-center text-xs font-medium tabular-nums",
                s === "11:15" ? "bg-[var(--jt-accent)] text-white" : "bg-[var(--jt-soft)] text-[var(--jt-ink)]",
              )}
            >
              {s}
            </span>
          ))}
        </div>
      </div>
      <Note
        className="-top-1 right-0"
        icon={<CalendarCheck className="size-4" />}
        tone={{ bg: "#E3F5EC", fg: "#17694a" }}
        title="New booking"
        body="Today, 11:15"
      />
      <Note
        className="bottom-0 right-0"
        icon={<BellRing className="size-4" />}
        tone={{ bg: "#FDEBE3", fg: "#a24a2a" }}
        title="Reminder sent"
        body="To tomorrow's patients"
      />
    </div>
  );
}

/** A slice of the clinic's live queue with two notes around it. */
function ClinicMini() {
  const rows = [
    { token: "12", name: "Dr. Mehta", state: "With doctor" },
    { token: "13", name: "Dr. Mehta", state: "Next" },
    { token: "08", name: "Dr. Iyer", state: "Waiting" },
  ];
  return (
    <div aria-hidden className="relative mt-4 hidden h-[236px] w-full lg:block">
      <div className="absolute left-2 top-5 w-[18rem] rounded-3xl bg-white p-5 shadow-[0_24px_50px_-30px_rgb(15_42_40/0.4)] ring-1 ring-black/5">
        <p className="flex items-center gap-2 text-sm font-semibold text-[#10302d]">
          <ListOrdered className="size-4 text-[var(--jt-accent)]" /> OPD queue
        </p>
        <ul className="mt-3 flex flex-col gap-1.5">
          {rows.map((r) => (
            <li key={r.token} className="flex items-center gap-3 rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs">
              <span className="inline-flex size-7 items-center justify-center rounded-lg bg-[var(--jt-soft)] font-semibold text-[var(--jt-ink)] tabular-nums">
                {r.token}
              </span>
              <span className="flex-1 text-slate-700">{r.name}</span>
              <span className={cn("font-medium", r.state === "With doctor" ? "text-[var(--jt-accent)]" : "text-slate-500")}>{r.state}</span>
            </li>
          ))}
        </ul>
      </div>
      <Note
        className="-top-1 right-0"
        icon={<Users className="size-4" />}
        tone={{ bg: "#E3F0FB", fg: "#1f5f99" }}
        title="3 doctors in"
        body="Across 2 branches"
      />
      <Note
        className="bottom-0 right-0"
        icon={<CalendarCheck className="size-4" />}
        tone={{ bg: "#E3F5EC", fg: "#17694a" }}
        title="Online booking"
        body="Token 14 added"
      />
    </div>
  );
}
