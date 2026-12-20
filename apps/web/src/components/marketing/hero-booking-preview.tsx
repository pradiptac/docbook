import type { CSSProperties } from "react";
import { BadgeCheck, CalendarCheck2, MapPin, Stethoscope } from "lucide-react";
import { Translated } from "@/components/i18n/translated";

/**
 * Hero product preview: the real booking flow in one card. A slot is picked,
 * the confirmation slip rises with a tick that draws in, and the heartbeat
 * line (the page's signature) traces once under it. Plays once on load and
 * shows the finished state for reduced motion (see "Hero booking preview" in
 * globals.css). Decorative for screen readers: the hero copy says the same.
 */
const MORNING = ["10:00", "10:30", "11:00", "11:30"];
const EVENING = ["4:30", "5:00", "5:30", "6:00"];
const PICKED = "11:30";

function Slot({ time, i }: { time: string; i: number }) {
  const picked = time === PICKED;
  return (
    <li
      className={
        picked
          ? "db-bk-pick relative flex h-9 items-center justify-center rounded-lg text-[13px] font-medium tabular-nums"
          : "db-bk-slot flex h-9 items-center justify-center rounded-lg bg-[var(--cms-accent-soft)]/70 text-[13px] tabular-nums text-[var(--cms-accent-ink)]"
      }
      style={{ "--i": i } as CSSProperties}
    >
      {time}
    </li>
  );
}

export function HeroBookingPreview() {
  return (
    <div aria-hidden className="db-bk relative mx-auto w-full max-w-[26rem]">
      {/* Calendar sheet peeking behind the card: the clinic's day board. */}
      <div className="absolute inset-x-6 -top-3 h-12 rounded-2xl bg-white/70 ring-1 ring-[var(--cms-ink)]/[0.06]" />
      <div className="relative rounded-2xl bg-white p-5 shadow-[0_24px_48px_-24px_rgb(15_42_40/0.28)] ring-1 ring-[var(--cms-ink)]/[0.08] sm:p-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]">
            <Stethoscope className="size-5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[15px] font-medium text-[var(--cms-ink)]">
              <Translated id="home.previewSpeciality" />
              <BadgeCheck className="size-4 text-[var(--cms-accent)]" strokeWidth={1.75} />
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[13px] text-[var(--cms-muted)]">
              <MapPin className="size-3.5" strokeWidth={1.75} />
              <Translated id="home.previewVisit" />
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <p className="mb-2 text-[13px] text-[var(--cms-muted)]">
              <Translated id="home.previewMorning" />
            </p>
            <ul className="grid grid-cols-4 gap-2">
              {MORNING.map((t, i) => (
                <Slot key={t} time={t} i={i} />
              ))}
            </ul>
          </div>
          <div className="hidden sm:block">
            <p className="mb-2 text-[13px] text-[var(--cms-muted)]">
              <Translated id="home.previewEvening" />
            </p>
            <ul className="grid grid-cols-4 gap-2">
              {EVENING.map((t, i) => (
                <Slot key={t} time={t} i={i + 4} />
              ))}
            </ul>
          </div>
        </div>

        {/* Confirmation slip */}
        <div className="db-bk-confirm mt-5 rounded-xl bg-[var(--cms-canvas)] p-4 ring-1 ring-[var(--cms-ink)]/[0.06]">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 36 36" className="size-9 shrink-0">
              <circle cx="18" cy="18" r="18" fill="var(--cms-accent)" />
              <path
                className="db-bk-tick"
                d="M11 18.5l4.6 4.6L25.5 13"
                pathLength={1}
                fill="none"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="min-w-0">
              <p className="text-[15px] font-medium text-[var(--cms-ink)]">
                <Translated id="home.previewBooked" />
              </p>
              <p className="text-[13px] text-[var(--cms-muted)]">
                <Translated id="home.previewBookedBody" />
              </p>
            </div>
          </div>
          <svg viewBox="0 0 320 28" className="mt-3 h-7 w-full" preserveAspectRatio="none">
            <path
              d="M0 16 H118 l7 -10 l9 20 l8 -24 l8 20 l6 -6 H320"
              fill="none"
              stroke="var(--cms-accent)"
              strokeOpacity="0.14"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              className="db-bk-ecg"
              d="M0 16 H118 l7 -10 l9 20 l8 -24 l8 20 l6 -6 H320"
              pathLength={1}
              fill="none"
              stroke="var(--cms-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <p className="mt-2 flex items-center gap-1.5 text-[13px] text-[var(--cms-muted)]">
            <CalendarCheck2 className="size-3.5" strokeWidth={1.75} />
            <Translated id="home.previewReminder" />
          </p>
        </div>
      </div>
    </div>
  );
}
