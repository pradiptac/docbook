import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { Translated } from "@/components/i18n/translated";

/**
 * "After you book": four things that keep happening once a slot is booked,
 * on one line that draws through them when the section scrolls into view.
 * Each stop has a small line drawing that moves once (bell rings, the queue
 * moves up, doses get ticked, the report chart draws). Strokes use the
 * shared .db-ill-draw-reveal pattern; transforms live under "Care journey"
 * in globals.css. Without JS or with reduced motion everything shows drawn.
 */

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const d = (ms: number) => ({ "--db-d": `${ms}ms` }) as CSSProperties;

function ReminderArt({ delay }: { delay: number }) {
  return (
    <svg viewBox="0 0 48 48" className="size-10">
      <g className="db-cj-swing" style={d(delay)}>
        <path {...STROKE} d="M24 9a8 8 0 0 0-8 8v6.5L13 29h22l-3-5.5V17a8 8 0 0 0-8-8z" />
        <path {...STROKE} d="M21 33a3 3 0 0 0 6 0" />
      </g>
      <path {...STROKE} className="db-ill-draw-reveal" pathLength={1} style={d(delay + 200)} d="M35 12.5a11 11 0 0 1 3.5 7.5" />
      <path {...STROKE} className="db-ill-draw-reveal" pathLength={1} style={d(delay + 200)} d="M13 12.5A11 11 0 0 0 9.5 20" />
    </svg>
  );
}

function QueueArt({ delay }: { delay: number }) {
  return (
    <svg viewBox="0 0 48 48" className="size-10">
      <path {...STROKE} strokeOpacity={0.35} d="M6 32h36" />
      {[10, 20, 30].map((x) => (
        <circle key={x} {...STROKE} cx={x} cy={24} r={3.5} />
      ))}
      {/* You: moves up one place in the queue. */}
      <circle className="db-cj-advance" style={d(delay + 150)} cx={40} cy={24} r={4} fill="currentColor" />
    </svg>
  );
}

function MedicineArt({ delay }: { delay: number }) {
  return (
    <svg viewBox="0 0 48 48" className="size-10">
      <g transform="rotate(-30 24 14)">
        <rect {...STROKE} x={12} y={9} width={24} height={10} rx={5} />
        <path {...STROKE} d="M24 9v10" />
      </g>
      {[12, 24, 36].map((x, i) => (
        <g key={x}>
          <circle {...STROKE} strokeOpacity={0.4} cx={x} cy={34} r={5} />
          <path
            {...STROKE}
            className="db-ill-draw-reveal"
            pathLength={1}
            style={d(delay + 150 + i * 180)}
            d={`M${x - 2.4} 34.2l1.7 1.7 3.3-3.6`}
          />
        </g>
      ))}
    </svg>
  );
}

function RecordArt({ delay }: { delay: number }) {
  return (
    <svg viewBox="0 0 48 48" className="size-10">
      <path {...STROKE} d="M14 7h14l8 8v25a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
      <path {...STROKE} d="M28 7v8h8" />
      <path {...STROKE} className="db-ill-draw-reveal" pathLength={1} style={d(delay + 150)} d="M17 33l5-5 4 3 6-7" />
    </svg>
  );
}

type Stop = { art: (p: { delay: number }) => ReactNode; title: MessageKey; body: MessageKey };

const STOPS: Stop[] = [
  { art: ReminderArt, title: "home.journey1Title", body: "home.journey1Body" },
  { art: QueueArt, title: "home.journey2Title", body: "home.journey2Body" },
  { art: MedicineArt, title: "home.journey3Title", body: "home.journey3Body" },
  { art: RecordArt, title: "home.journey4Title", body: "home.journey4Body" },
];

export function CareJourney({ brand, showLink = true }: { brand: string; showLink?: boolean }) {
  return (
    <div className="relative">
      {/* The line through the stops: across on wide screens, down on phones. */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-7 top-7 hidden h-px w-[calc(75%+1.125rem)] bg-[var(--cms-accent)]/15 lg:block"
      >
        <span className="db-cj-line absolute inset-0 origin-left bg-[var(--cms-accent)]/60" />
      </span>
      <span
        aria-hidden
        className="absolute bottom-6 left-7 top-7 w-px bg-[var(--cms-accent)]/20 lg:hidden"
      />
      <ol className="relative grid gap-8 lg:grid-cols-4 lg:gap-6">
        {STOPS.map(({ art: Art, title, body }, i) => (
          <li key={title} className="relative flex gap-5 lg:flex-col lg:gap-5">
            <span
              aria-hidden
              className="relative z-10 inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white text-[var(--cms-accent)] ring-1 ring-[var(--cms-ink)]/[.08] shadow-[0_0_0_6px_var(--cms-section-bg,var(--cms-canvas))]"
            >
              <Art delay={i * 380} />
            </span>
            <div className="flex flex-col gap-1.5 pt-1 lg:pt-0 lg:pr-4">
              <h3 className="text-base font-medium text-[var(--cms-ink)]">
                <Translated id={title} params={{ brand }} />
              </h3>
              <p className="text-[15px] leading-relaxed text-[var(--cms-muted)]">
                <Translated id={body} params={{ brand }} />
              </p>
            </div>
          </li>
        ))}
      </ol>
      {showLink ? (
        <Link
          href="/how-it-works"
          className="mt-10 inline-flex items-center gap-1.5 text-[15px] font-medium text-[var(--cms-accent-ink)] underline-offset-4 hover:underline"
        >
          <Translated id="home.journeyLink" />
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      ) : null}
    </div>
  );
}
