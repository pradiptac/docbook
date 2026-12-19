/**
 * Decorative homepage illustrations (inline SVG, no JS). Every SVG is
 * aria-hidden; motion lives in globals.css under "Homepage illustrations" and
 * is switched off for prefers-reduced-motion. Lines that "draw" use
 * pathLength="1" so CSS can animate stroke-dashoffset from 1 to 0.
 */
import type { CSSProperties } from "react";

const BLUE = "var(--cms-accent, #1F4FB8)";
const BLUE_SOFT = "var(--cms-accent-soft, #E6F0FF)";
const INK = "#0A0A0A";
const MUTED = "#A3A3A3";
const ROSE = "#EF8B7C";
const PINK_SOFT = "#FDE5DF";
const GREEN = "#15803D";
const GREEN_SOFT = "#DCFCE7";
const YELLOW = "#FFE08A";

/** Booking card: a slot gets picked and the confirmation tick draws in. */
export function HeroBookingCard({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 220"
      className={className}
      aria-hidden
      focusable="false"
    >
      <rect x="16" y="20" width="180" height="196" rx="24" fill={BLUE} opacity="0.08" />
      <rect x="10" y="10" width="180" height="196" rx="24" fill="#fff" stroke="#0000001a" />
      {/* Title + subtitle bars */}
      <rect x="30" y="30" width="74" height="9" rx="4.5" fill={INK} />
      <rect x="30" y="46" width="48" height="7" rx="3.5" fill={MUTED} />
      {/* Doctor avatar */}
      <circle cx="158" cy="42" r="16" fill={PINK_SOFT} />
      <circle cx="158" cy="38" r="5.5" fill="#fff" />
      <path d="M148 52 a10 8 0 0 1 20 0" fill="#fff" />
      {/* Slots */}
      {[30, 82, 134].map((x) =>
        [76, 106].map((y) =>
          x === 82 && y === 106 ? null : (
            <rect key={`${x}-${y}`} x={x} y={y} width="40" height="22" rx="11" fill={BLUE_SOFT} />
          ),
        ),
      )}
      <rect
        className="db-ill-slot"
        x="82"
        y="106"
        width="40"
        height="22"
        rx="11"
        fill={BLUE}
      />
      <line x1="30" y1="146" x2="170" y2="146" stroke="#0000000f" strokeWidth="2" />
      {/* Confirmation */}
      <circle cx="52" cy="176" r="17" fill={GREEN_SOFT} />
      <path
        className="db-ill-draw-in"
        style={{ "--db-d": "900ms" } as CSSProperties}
        d="M43.5 176.5 l6 6 l12 -13"
        pathLength={1}
        fill="none"
        stroke={GREEN}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="78" y="167" width="82" height="8" rx="4" fill={INK} />
      <rect x="78" y="181" width="56" height="7" rx="3.5" fill={MUTED} />
    </svg>
  );
}

const ECG_PATH = "M8 108 H66 l8 -16 l10 34 l9 -46 l9 40 l7 -12 H212";

/** Heart with a beat and an ECG trace running across it. */
export function HeroHeartPulse({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 200"
      className={className}
      aria-hidden
      focusable="false"
    >
      <circle cx="110" cy="100" r="80" fill={PINK_SOFT} opacity="0.75" />
      <circle cx="34" cy="40" r="9" fill={YELLOW} />
      <path
        className="db-ill-twinkle"
        d="M186 26 v18 M177 35 h18"
        stroke={BLUE}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        className="db-ill-heartbeat"
        d="M110 152 C60 117 50 80 77 63 C94 52 106 60 110 73 C114 60 126 52 143 63 C170 80 160 117 110 152 Z"
        fill="#fff"
        stroke={ROSE}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d={ECG_PATH}
        fill="none"
        stroke={BLUE}
        strokeOpacity="0.16"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        className="db-ill-ecg"
        d={ECG_PATH}
        pathLength={1}
        fill="none"
        stroke={BLUE}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type StepKind = "find" | "pick" | "confirm";

/** Small "how it works" illustration; strokes draw in when the section reveals. */
export function StepIllustration({
  kind,
  className,
}: {
  kind: StepKind;
  className?: string;
}) {
  const draw = "db-ill-draw-reveal";
  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden focusable="false">
      <ellipse cx="60" cy="88" rx="34" ry="4" fill="#0000000d" />
      {kind === "find" ? (
        <>
          <path
            d="M46 80 C46 80 24 56 24 40 a22 22 0 0 1 44 0 C68 56 46 80 46 80 Z"
            fill={BLUE_SOFT}
            stroke={BLUE}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="46" cy="40" r="7.5" fill="#fff" stroke={BLUE} strokeWidth="2.5" />
          <circle
            className={draw}
            style={{ "--db-d": "0ms" } as CSSProperties}
            cx="80"
            cy="46"
            r="17"
            pathLength={1}
            fill="#ffffff99"
            stroke={INK}
            strokeWidth="3.5"
          />
          <path
            className={draw}
            style={{ "--db-d": "350ms" } as CSSProperties}
            d="M92.5 58.5 L105 71"
            pathLength={1}
            stroke={INK}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </>
      ) : null}
      {kind === "pick" ? (
        <>
          <rect x="20" y="16" width="80" height="68" rx="12" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <path d="M20 34 H100" stroke={INK} strokeWidth="2.5" />
          <path d="M42 10 v12 M78 10 v12" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3].map((col) =>
              row === 1 && col === 2 ? null : (
                <circle
                  key={`${row}-${col}`}
                  cx={36 + col * 16}
                  cy={48 + row * 13}
                  r="3"
                  fill={MUTED}
                />
              ),
            ),
          )}
          <rect className="db-ill-slot" x="59" y="52" width="18" height="18" rx="6" fill={BLUE} />
          <path
            className={draw}
            style={{ "--db-d": "300ms" } as CSSProperties}
            d="M63 61.5 l3.5 3.5 l6.5 -7"
            pathLength={1}
            fill="none"
            stroke="#fff"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : null}
      {kind === "confirm" ? (
        <>
          <rect x="38" y="6" width="44" height="80" rx="11" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <path d="M53 13 h14" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="60" cy="44" r="15" fill={GREEN_SOFT} />
          <path
            className={draw}
            style={{ "--db-d": "250ms" } as CSSProperties}
            d="M52.5 44.5 l5 5 l10 -11"
            pathLength={1}
            fill="none"
            stroke={GREEN}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="48" y="66" width="24" height="5" rx="2.5" fill={MUTED} />
          <path
            className={draw}
            style={{ "--db-d": "650ms" } as CSSProperties}
            d="M24 30 l-7 -5 M22 46 h-9 M24 62 l-7 5 M96 30 l7 -5 M98 46 h9 M96 62 l7 5"
            pathLength={1}
            stroke={YELLOW}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </>
      ) : null}
    </svg>
  );
}

/** Slow ECG trace for the closing call-to-action background. */
export function CtaPulseLine({ className }: { className?: string }) {
  const d =
    "M0 50 H260 l12 -18 l14 40 l14 -52 l14 46 l10 -16 H640 l12 -18 l14 40 l14 -52 l14 46 l10 -16 H1200";
  return (
    <svg
      viewBox="0 0 1200 100"
      preserveAspectRatio="none"
      className={className}
      aria-hidden
      focusable="false"
    >
      <path d={d} fill="none" stroke={BLUE} strokeOpacity="0.1" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      <path
        className="db-ill-ecg db-ill-ecg-slow"
        d={d}
        pathLength={1}
        fill="none"
        stroke={BLUE}
        strokeOpacity="0.45"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
