import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Small colour spot illustrations: test equipment and body parts, drawn
 * flat and friendly on a 64×64 canvas (no needles, no blood). Used in tiles
 * and the "medical icon band". Decorative: aria-hidden, the tile text names
 * the thing. Inside a `.group`, a hover gives a small tilt (globals.css,
 * "Medical spots").
 */

const C = {
  teal: "#0e7c74",
  dark: "#0b4f4a",
  mint: "#dcf1ec",
  mint2: "#bfe6dc",
  sky: "#e3edfb",
  sky2: "#a9c8ee",
  blue: "#5b8fd6",
  peach: "#fde5df",
  peach2: "#f7c3b5",
  coral: "#ef8b7c",
  rose: "#e98a9a",
  sun: "#ffe08a",
  sun2: "#f4c34f",
  white: "#ffffff",
  line: "rgb(15 42 40 / 0.16)",
};

const s = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const EQUIPMENT_SPOTS = [
  "stethoscope",
  "thermometer",
  "bpMonitor",
  "microscope",
  "testTubes",
  "petriDish",
  "ecgMonitor",
  "xray",
  "oximeter",
  "glucometer",
  "scale",
  "otoscope",
  "eyeChart",
  "reflexHammer",
  "firstAid",
  "pillBottle",
  "mriScanner",
  "ultrasound",
] as const;

export const BODY_SPOTS = [
  "heart",
  "lungs",
  "brain",
  "kidney",
  "liver",
  "stomach",
  "tooth",
  "eye",
  "ear",
  "bone",
  "knee",
  "spine",
  "skin",
  "hand",
  "foot",
  "dna",
  "baby",
  "flower",
] as const;

export type MedicalSpotName = (typeof EQUIPMENT_SPOTS)[number] | (typeof BODY_SPOTS)[number];

const SPOTS: Record<MedicalSpotName, () => ReactNode> = {
  // ── Equipment ──────────────────────────────────────────────────────────
  stethoscope: () => (
    <>
      <path d="M20 12v12a10 10 0 0 0 20 0V12" fill="none" stroke={C.dark} strokeWidth="3.5" {...s} />
      <circle cx="20" cy="11" r="2.5" fill={C.teal} />
      <circle cx="40" cy="11" r="2.5" fill={C.teal} />
      <path d="M30 34v6a10 10 0 0 0 10 10h2" fill="none" stroke={C.dark} strokeWidth="3.5" {...s} />
      <circle cx="47" cy="47" r="8" fill={C.mint2} stroke={C.dark} strokeWidth="3" />
      <circle cx="47" cy="47" r="3" fill={C.white} />
    </>
  ),
  thermometer: () => (
    <>
      <rect x="27" y="8" width="10" height="38" rx="5" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <rect x="30" y="22" width="4" height="26" rx="2" fill={C.coral} />
      <circle cx="32" cy="50" r="8" fill={C.coral} />
      <circle cx="29.5" cy="47.5" r="2" fill={C.white} opacity="0.7" />
      {[16, 22, 28, 34].map((y) => (
        <path key={y} d={`M38 ${y}h4`} stroke={C.dark} strokeWidth="1.5" opacity="0.4" {...s} />
      ))}
    </>
  ),
  bpMonitor: () => (
    <>
      <rect x="8" y="14" width="30" height="36" rx="6" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <rect x="12" y="18" width="22" height="13" rx="3" fill={C.mint} />
      <path d="M15 26h4l2-4 3 7 2-3h4" fill="none" stroke={C.teal} strokeWidth="1.8" {...s} />
      <circle cx="17" cy="40" r="3" fill={C.teal} />
      <circle cx="29" cy="40" r="3" fill={C.mint2} />
      <path d="M38 30c8 0 8 10 14 10" fill="none" stroke={C.dark} strokeWidth="2" {...s} />
      <rect x="46" y="34" width="12" height="20" rx="5" fill={C.sky2} />
    </>
  ),
  microscope: () => (
    <>
      <rect x="12" y="50" width="40" height="6" rx="3" fill={C.dark} />
      <path d="M22 50c0-12 8-20 20-20" fill="none" stroke={C.teal} strokeWidth="5" {...s} />
      <rect x="28" y="10" width="10" height="24" rx="3" fill={C.teal} transform="rotate(-20 33 22)" />
      <rect x="27" y="7" width="12" height="6" rx="2" fill={C.dark} transform="rotate(-20 33 10)" />
      <rect x="34" y="40" width="20" height="4" rx="2" fill={C.sky2} />
      <circle cx="40" cy="36" r="3" fill={C.sun} />
    </>
  ),
  testTubes: () => (
    <>
      {[
        [14, C.mint2, 20],
        [28, C.sky2, 14],
        [42, C.peach2, 24],
      ].map(([x, f, top]) => (
        <g key={x as number}>
          <rect x={x as number} y="10" width="9" height="36" rx="4.5" fill={C.white} stroke={C.line} strokeWidth="1.5" />
          <rect x={(x as number) + 2} y={top as number} width="5" height={44 - (top as number)} rx="2.5" fill={f as string} />
        </g>
      ))}
      <rect x="8" y="38" width="48" height="6" rx="3" fill={C.teal} />
      <rect x="11" y="44" width="4" height="12" rx="2" fill={C.dark} />
      <rect x="49" y="44" width="4" height="12" rx="2" fill={C.dark} />
    </>
  ),
  petriDish: () => (
    <>
      <ellipse cx="32" cy="38" rx="24" ry="12" fill={C.sky} stroke={C.line} strokeWidth="1.5" />
      <ellipse cx="32" cy="34" rx="24" ry="12" fill={C.white} stroke={C.sky2} strokeWidth="2" />
      <circle cx="24" cy="33" r="4" fill={C.mint2} />
      <circle cx="37" cy="30" r="3" fill={C.sun} />
      <circle cx="40" cy="38" r="2.5" fill={C.peach2} />
      <circle cx="29" cy="39" r="2" fill={C.teal} opacity="0.5" />
    </>
  ),
  ecgMonitor: () => (
    <>
      <rect x="8" y="12" width="48" height="34" rx="6" fill={C.dark} />
      <rect x="12" y="16" width="40" height="26" rx="3" fill="#123f3b" />
      <path d="M14 30h8l3-7 4 14 4-10 2 3h13" fill="none" stroke="#7fe0c8" strokeWidth="2.2" {...s} />
      <rect x="26" y="46" width="12" height="6" fill={C.teal} />
      <rect x="18" y="52" width="28" height="4" rx="2" fill={C.teal} />
    </>
  ),
  xray: () => (
    <>
      <rect x="12" y="8" width="40" height="48" rx="5" fill="#2c4a5e" />
      <path d="M32 14v36" stroke={C.white} strokeWidth="2.5" opacity="0.85" {...s} />
      {[20, 27, 34, 41].map((y, i) => (
        <g key={y} opacity={0.75 - i * 0.08}>
          <path d={`M30 ${y}c-6-2-10 0-12 4`} fill="none" stroke={C.white} strokeWidth="2" {...s} />
          <path d={`M34 ${y}c6-2 10 0 12 4`} fill="none" stroke={C.white} strokeWidth="2" {...s} />
        </g>
      ))}
      <circle cx="46" cy="14" r="2" fill={C.sky2} />
    </>
  ),
  oximeter: () => (
    <>
      <path d="M14 40c0-12 6-18 18-18h4v20H18a4 4 0 0 1-4-2z" fill={C.peach} />
      <rect x="24" y="16" width="30" height="30" rx="8" fill={C.teal} />
      <rect x="29" y="21" width="20" height="13" rx="3" fill={C.white} />
      <text x="39" y="31" textAnchor="middle" fontSize="9" fontWeight="700" fill={C.teal} fontFamily="system-ui, sans-serif">98</text>
      <path d="M30 40h4l2-3 2 5 2-2h8" fill="none" stroke={C.mint} strokeWidth="1.8" {...s} />
    </>
  ),
  glucometer: () => (
    <>
      <rect x="16" y="10" width="28" height="44" rx="10" fill={C.sky2} />
      <rect x="21" y="16" width="18" height="14" rx="3" fill={C.white} />
      <text x="30" y="26.5" textAnchor="middle" fontSize="8" fontWeight="700" fill={C.dark} fontFamily="system-ui, sans-serif">110</text>
      <circle cx="30" cy="40" r="5" fill={C.white} />
      <rect x="27" y="2" width="6" height="12" rx="1.5" fill={C.sun} />
      <rect x="44" y="40" width="10" height="4" rx="2" fill={C.mint2} />
    </>
  ),
  scale: () => (
    <>
      <rect x="10" y="22" width="44" height="32" rx="9" fill={C.mint2} />
      <rect x="14" y="26" width="36" height="24" rx="7" fill={C.white} />
      <path d="M22 36a10 10 0 0 1 20 0" fill="none" stroke={C.teal} strokeWidth="3" {...s} />
      <path d="M32 36l4-6" stroke={C.coral} strokeWidth="2.5" {...s} />
      <circle cx="32" cy="36" r="2" fill={C.dark} />
    </>
  ),
  otoscope: () => (
    <>
      <rect x="10" y="30" width="26" height="12" rx="6" fill={C.teal} transform="rotate(-30 23 36)" />
      <path d="M33 26l12-7 6 10-12 7z" fill={C.dark} />
      <path d="M45 19l9-5 2 4-9 5z" fill={C.sky2} />
      <circle cx="40" cy="28" r="3" fill={C.sun} />
      <rect x="10" y="44" width="12" height="12" rx="4" fill={C.mint2} />
    </>
  ),
  eyeChart: () => (
    <>
      <rect x="14" y="6" width="36" height="52" rx="5" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <text x="32" y="22" textAnchor="middle" fontSize="13" fontWeight="800" fill={C.dark} fontFamily="system-ui, sans-serif">E</text>
      <text x="32" y="33" textAnchor="middle" fontSize="8" fontWeight="800" fill={C.dark} fontFamily="system-ui, sans-serif">F P</text>
      <text x="32" y="42" textAnchor="middle" fontSize="6" fontWeight="800" fill={C.teal} fontFamily="system-ui, sans-serif">T O Z</text>
      <text x="32" y="49" textAnchor="middle" fontSize="4" fontWeight="800" fill={C.teal} fontFamily="system-ui, sans-serif">L P E D</text>
      <rect x="20" y="52" width="24" height="2" rx="1" fill={C.coral} />
    </>
  ),
  reflexHammer: () => (
    <>
      <rect x="30" y="20" width="4.5" height="36" rx="2.25" fill={C.dark} transform="rotate(25 32 38)" />
      <path d="M14 16a8 8 0 0 1 8-8h20a8 8 0 0 1 0 16H22a8 8 0 0 1-8-8z" fill={C.coral} transform="rotate(25 32 16)" />
      <circle cx="44" cy="52" r="3" fill={C.mint2} />
    </>
  ),
  firstAid: () => (
    <>
      <rect x="22" y="10" width="20" height="10" rx="4" fill="none" stroke={C.dark} strokeWidth="3" />
      <rect x="8" y="18" width="48" height="36" rx="7" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <rect x="8" y="18" width="48" height="8" rx="4" fill={C.mint} />
      <path d="M32 30v16M24 38h16" stroke={C.coral} strokeWidth="5" {...s} />
    </>
  ),
  pillBottle: () => (
    <>
      <rect x="16" y="8" width="26" height="9" rx="3" fill={C.teal} />
      <rect x="18" y="16" width="22" height="38" rx="5" fill={C.sun} />
      <rect x="18" y="26" width="22" height="16" fill={C.white} />
      <path d="M25 34h8M29 30v8" stroke={C.teal} strokeWidth="2.5" {...s} />
      <rect x="44" y="38" width="14" height="7" rx="3.5" fill={C.sky2} transform="rotate(-30 51 41)" />
      <circle cx="48" cy="52" r="3.5" fill={C.peach2} />
    </>
  ),
  mriScanner: () => (
    <>
      <circle cx="26" cy="30" r="20" fill={C.sky2} />
      <circle cx="26" cy="30" r="10" fill={C.white} />
      <rect x="20" y="36" width="40" height="7" rx="3.5" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <rect x="12" y="50" width="44" height="5" rx="2.5" fill={C.dark} />
      <circle cx="12" cy="18" r="2" fill={C.teal} />
    </>
  ),
  ultrasound: () => (
    <>
      <rect x="6" y="10" width="34" height="28" rx="5" fill={C.dark} />
      <path d="M23 15l-12 18h24z" fill="#3a6b67" />
      <ellipse cx="23" cy="28" rx="5" ry="3.5" fill="#9fd9cc" />
      <path d="M40 30c6 0 6 10 10 12" fill="none" stroke={C.dark} strokeWidth="2" {...s} />
      <path d="M46 40h10l-2 14h-6z" fill={C.mint2} />
      <rect x="45" y="38" width="12" height="4" rx="2" fill={C.teal} />
    </>
  ),

  // ── Body parts ─────────────────────────────────────────────────────────
  heart: () => (
    <>
      <path d="M32 54C10 40 6 26 13 18c6-7 15-5 19 2c4-7 13-9 19-2c7 8 3 22-19 36z" fill={C.coral} />
      <path d="M19 22c-3 2-4 6-3 9" fill="none" stroke={C.white} strokeWidth="3" opacity="0.6" {...s} />
      <path d="M18 34h8l3-5 4 9 3-5h10" fill="none" stroke={C.white} strokeWidth="2.2" {...s} />
    </>
  ),
  lungs: () => (
    <>
      <path d="M32 8v20" stroke={C.sky2} strokeWidth="4" {...s} />
      <path d="M32 26l-6 6M32 26l6 6" stroke={C.sky2} strokeWidth="3" {...s} />
      <path d="M26 20c-10 0-16 12-16 24c0 6 4 10 10 10c6 0 8-4 8-10V22z" fill={C.peach2} />
      <path d="M38 20c10 0 16 12 16 24c0 6-4 10-10 10c-6 0-8-4-8-10V22z" fill={C.peach2} />
      <path d="M18 36c2 4 4 6 7 6M46 36c-2 4-4 6-7 6" fill="none" stroke={C.coral} strokeWidth="1.8" opacity="0.6" {...s} />
    </>
  ),
  brain: () => (
    <>
      <path d="M32 12c-4-4-12-4-15 1c-6 0-9 6-7 11c-4 4-3 11 2 14c0 6 6 10 12 8c3 4 8 4 8 0z" fill="#f4b6c2" />
      <path d="M32 12c4-4 12-4 15 1c6 0 9 6 7 11c4 4 3 11-2 14c0 6-6 10-12 8c-3 4-8 4-8 0z" fill="#f0a3b4" />
      <path d="M32 12v34" stroke={C.rose} strokeWidth="1.8" {...s} />
      <path d="M18 22c3 0 5 2 5 5M16 34c4-1 7 1 8 4M46 22c-3 0-5 2-5 5M48 34c-4-1-7 1-8 4" fill="none" stroke={C.rose} strokeWidth="1.8" {...s} />
      <rect x="29" y="46" width="6" height="10" rx="3" fill={C.peach2} />
    </>
  ),
  kidney: () => (
    <>
      <path d="M22 10c-10 0-14 10-14 22s4 22 14 22c8 0 10-6 8-12c-2-4-2-8 0-12c2-6 0-20-8-20z" fill="#e7917c" />
      <path d="M42 10c10 0 14 10 14 22s-4 22-14 22c-8 0-10-6-8-12c2-4 2-8 0-12c-2-6 0-20 8-20z" fill="#e7917c" />
      <path d="M30 32h4" stroke={C.sky2} strokeWidth="3" {...s} />
      <path d="M14 22c-1 4-1 8 0 12" fill="none" stroke={C.white} strokeWidth="2.5" opacity="0.5" {...s} />
    </>
  ),
  liver: () => (
    <>
      <path d="M8 26c0-8 8-12 20-12c14 0 28 2 28 10c0 10-14 22-26 26c-6 2-10-2-12-6C12 40 8 34 8 26z" fill="#d98a6c" />
      <path d="M30 14c0 10-2 22-10 30" fill="none" stroke="#c2765a" strokeWidth="1.8" {...s} />
      <ellipse cx="38" cy="40" rx="5" ry="4" fill={C.mint2} />
      <path d="M14 24c2-4 6-5 10-5" fill="none" stroke={C.white} strokeWidth="2.5" opacity="0.45" {...s} />
    </>
  ),
  stomach: () => (
    <>
      <path d="M24 6v10c0 6-14 6-14 20c0 12 10 20 22 20s22-8 22-18c0-8-8-12-14-10c-4 1-6 6-10 6c-4 0-4-4-4-8V6z" fill={C.peach2} />
      <path d="M48 46c4 2 8 2 10 6" fill="none" stroke={C.peach2} strokeWidth="5" {...s} />
      <path d="M18 32c0 8 6 14 14 14" fill="none" stroke={C.coral} strokeWidth="1.8" opacity="0.55" {...s} />
    </>
  ),
  tooth: () => (
    <>
      <path d="M18 10c-6 0-10 6-10 14c0 8 4 12 6 20c2 8 4 12 8 12c4 0 4-10 10-10s6 10 10 10c4 0 6-4 8-12c2-8 6-12 6-20c0-8-4-14-10-14c-6 0-8 4-14 4s-8-4-14-4z" fill={C.white} stroke={C.sky2} strokeWidth="2" />
      <path d="M16 18c-2 2-3 6-2 10" fill="none" stroke={C.sky2} strokeWidth="2.5" {...s} />
      <path d="M50 8l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill={C.sun2} />
    </>
  ),
  eye: () => (
    <>
      <path d="M4 32c8-12 18-18 28-18s20 6 28 18c-8 12-18 18-28 18S12 44 4 32z" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <circle cx="32" cy="32" r="12" fill={C.teal} />
      <circle cx="32" cy="32" r="6" fill={C.dark} />
      <circle cx="28" cy="28" r="3" fill={C.white} />
    </>
  ),
  ear: () => (
    <>
      <path d="M36 8c-12 0-20 8-20 20c0 8 4 12 6 16c2 6 2 12 10 12c6 0 8-4 8-8c0-6 10-10 10-20C50 16 44 8 36 8z" fill={C.peach2} />
      <path d="M28 26c0-6 4-10 9-10c5 0 8 4 8 9c0 5-6 6-6 12" fill="none" stroke={C.coral} strokeWidth="2.5" {...s} />
      <path d="M8 24c2 4 2 8 0 12M2 20c4 6 4 14 0 20" fill="none" stroke={C.teal} strokeWidth="2" opacity="0.6" {...s} />
    </>
  ),
  bone: () => (
    <>
      <g transform="rotate(-35 32 32)">
        <rect x="18" y="27" width="28" height="10" rx="5" fill={C.white} stroke={C.line} strokeWidth="1.5" />
        <circle cx="16" cy="26" r="7" fill={C.white} stroke={C.line} strokeWidth="1.5" />
        <circle cx="16" cy="38" r="7" fill={C.white} stroke={C.line} strokeWidth="1.5" />
        <circle cx="48" cy="26" r="7" fill={C.white} stroke={C.line} strokeWidth="1.5" />
        <circle cx="48" cy="38" r="7" fill={C.white} stroke={C.line} strokeWidth="1.5" />
        <rect x="16" y="28" width="32" height="8" fill={C.white} />
      </g>
      <circle cx="50" cy="52" r="3" fill={C.mint2} />
    </>
  ),
  knee: () => (
    <>
      <rect x="22" y="4" width="14" height="24" rx="6" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <path d="M18 26c0-4 4-6 11-6s11 2 11 6v2H18z" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <ellipse cx="40" cy="30" rx="5" ry="6" fill={C.sky2} />
      <path d="M20 34h18v2c0 2-2 4-4 4v18H24V40c-2 0-4-2-4-4z" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <path d="M19 31h20" stroke={C.mint2} strokeWidth="3" {...s} />
    </>
  ),
  spine: () => (
    <>
      {[6, 15, 24, 33, 42, 51].map((y, i) => (
        <g key={y}>
          <rect x={22 - i * 0.6} y={y} width={20 + i * 1.2} height="7" rx="3.5" fill={C.white} stroke={C.line} strokeWidth="1.5" />
          <rect x="29" y={y + 1.5} width="6" height="4" rx="2" fill={C.sky2} />
        </g>
      ))}
    </>
  ),
  skin: () => (
    <>
      <rect x="8" y="16" width="48" height="10" rx="4" fill={C.peach2} />
      <rect x="8" y="26" width="48" height="12" fill={C.peach} />
      <rect x="8" y="38" width="48" height="12" rx="4" fill={C.sun} opacity="0.6" />
      <path d="M18 16V8M28 16V10M40 16V7M50 16V11" stroke={C.dark} strokeWidth="1.6" opacity="0.55" {...s} />
      <path d="M18 26v10M40 26v8" stroke={C.coral} strokeWidth="1.5" opacity="0.6" {...s} />
      <circle cx="30" cy="44" r="3" fill={C.white} />
    </>
  ),
  hand: () => (
    <>
      <path d="M22 56c-6-4-10-10-12-18c-1-4 4-6 6-2l4 6V14a3.5 3.5 0 0 1 7 0v16-20a3.5 3.5 0 0 1 7 0v20-17a3.5 3.5 0 0 1 7 0v18-12a3.5 3.5 0 0 1 7 0v22c0 8-4 14-10 17z" fill={C.peach2} />
      <path d="M27 30v-2M34 30v-2M41 30v-1" stroke={C.coral} strokeWidth="1.5" opacity="0.6" {...s} />
      <circle cx="12" cy="14" r="5" fill={C.mint2} />
      <path d="M12 11v6M9 14h6" stroke={C.teal} strokeWidth="2" {...s} />
    </>
  ),
  foot: () => (
    <>
      <path d="M30 22c-9 0-12 8-12 16c0 8 4 11 4 16c0 4 3 6 7 6s8-3 8-9c0-6 5-10 5-17c0-8-4-12-12-12z" fill={C.peach2} />
      {[
        [24, 13, 4.5],
        [32, 10, 3.8],
        [39, 12, 3.3],
        [44, 16, 2.8],
        [47, 21, 2.4],
      ].map(([cx, cy, rr]) => (
        <circle key={cx} cx={cx} cy={cy} r={rr} fill={C.peach2} />
      ))}
      <path d="M24 40c1 5 3 8 6 9" fill="none" stroke={C.coral} strokeWidth="1.6" opacity="0.5" {...s} />
    </>
  ),
  dna: () => (
    <>
      <path d="M20 6c0 14 24 14 24 26S20 44 20 58" fill="none" stroke={C.teal} strokeWidth="3.5" {...s} />
      <path d="M44 6c0 14-24 14-24 26s24 12 24 26" fill="none" stroke={C.coral} strokeWidth="3.5" {...s} />
      {[12, 20, 44, 52].map((y) => (
        <path key={y} d={`M24 ${y}h16`} stroke={C.sky2} strokeWidth="2.5" {...s} />
      ))}
    </>
  ),
  baby: () => (
    <>
      <rect x="26" y="4" width="12" height="8" rx="4" fill={C.peach2} />
      <rect x="22" y="12" width="20" height="6" rx="2" fill={C.sky2} />
      <rect x="20" y="18" width="24" height="38" rx="9" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <rect x="23" y="34" width="18" height="18" rx="6" fill={C.sky} />
      {[26, 32, 38].map((y) => (
        <path key={y} d={`M38 ${y}h3`} stroke={C.dark} strokeWidth="1.5" opacity="0.4" {...s} />
      ))}
      <path d="M50 14c-3-2-5 1-3 4l3 3 3-3c2-3 0-6-3-4z" fill={C.coral} />
    </>
  ),
  flower: () => (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="32" cy="18" rx="8" ry="12" fill="#f4b6c2" transform={`rotate(${a} 32 30)`} />
      ))}
      <circle cx="32" cy="30" r="7" fill={C.sun} />
      <path d="M32 44v14" stroke={C.teal} strokeWidth="3" {...s} />
      <path d="M32 52c4-6 10-6 12-4c-2 4-8 6-12 4z" fill={C.mint2} />
    </>
  ),
};

const TONES = {
  mint: C.mint,
  sky: C.sky,
  peach: C.peach,
  sun: "#fff3c9",
} as const;
export type SpotTone = keyof typeof TONES;

/** Default backdrop per spot: equipment cool, body parts warm. */
function defaultTone(name: MedicalSpotName): SpotTone {
  if ((EQUIPMENT_SPOTS as readonly string[]).includes(name)) return name.length % 2 ? "sky" : "mint";
  return name.length % 2 ? "peach" : "mint";
}

export function MedicalSpot({
  name,
  className,
  tone,
  plain,
}: {
  name: MedicalSpotName;
  className?: string;
  /** Backdrop colour; omit for the default, or pass `plain` for none. */
  tone?: SpotTone;
  plain?: boolean;
}) {
  const draw = SPOTS[name];
  if (!draw) return null;
  return (
    <svg viewBox="0 0 64 64" className={cn("db-spot size-12", className)} aria-hidden focusable="false">
      {plain ? null : <rect width="64" height="64" rx="18" fill={TONES[tone ?? defaultTone(name)]} />}
      <g transform={plain ? undefined : "translate(6.4 6.4) scale(0.8)"}>{draw()}</g>
    </svg>
  );
}

/** CMS icon names that have a matching spot (others keep the line icon). */
export const SPOT_FOR_ICON: Partial<Record<string, MedicalSpotName>> = {
  thermometer: "thermometer",
  baby: "baby",
  sparkles: "skin",
  flower: "flower",
  smile: "tooth",
  bone: "knee",
  eye: "eye",
  brain: "brain",
  ear: "ear",
  heart: "heart",
  activity: "ecgMonitor",
  stethoscope: "stethoscope",
  pill: "pillBottle",
};

/** Speciality slug → spot, for speciality tiles. */
export const SPOT_FOR_SPECIALITY: Partial<Record<string, MedicalSpotName>> = {
  "general-physician": "stethoscope",
  dermatology: "skin",
  pediatrics: "baby",
  gynecology: "flower",
  orthopedics: "knee",
  dentistry: "tooth",
  ent: "ear",
  cardiology: "heart",
  psychiatry: "brain",
  neurology: "brain",
  ophthalmology: "eye",
  nephrology: "kidney",
  urology: "kidney",
  gastroenterology: "stomach",
  hepatology: "liver",
  pulmonology: "lungs",
  "chest-medicine": "lungs",
  endocrinology: "glucometer",
  diabetology: "glucometer",
  physiotherapy: "spine",
  podiatry: "foot",
  rheumatology: "hand",
  radiology: "xray",
  pathology: "microscope",
  oncology: "dna",
  genetics: "dna",
};

/** Lab test name → spot, by keyword (first match wins). */
const LAB_KEYWORDS: Array<[RegExp, MedicalSpotName]> = [
  [/thyroid|tsh|t3|t4/i, "dna"],
  [/sugar|glucose|hba1c|diabet/i, "glucometer"],
  [/lipid|cholesterol|cardiac|heart|ecg|troponin/i, "heart"],
  [/liver|lft|sgpt|sgot|bilirubin/i, "liver"],
  [/kidney|kft|creatinine|urea|renal/i, "kidney"],
  [/urine|stool|culture/i, "petriDish"],
  [/x-?ray|scan|mri|ct\b|ultra/i, "xray"],
  [/vitamin|iron|ferritin|b12/i, "pillBottle"],
  [/package|full body|checkup|check-up|profile/i, "firstAid"],
  [/cbc|blood count|haemo|hemo/i, "microscope"],
];
export function spotForLabTest(name: string): MedicalSpotName {
  for (const [re, spot] of LAB_KEYWORDS) if (re.test(name)) return spot;
  return "testTubes";
}

/** Health concern → spot, by words in its name, then by its icon. */
const CONCERN_KEYWORDS: Array<[RegExp, MedicalSpotName]> = [
  [/stomach|acidity|gas|digest|loose motion|constipation/i, "stomach"],
  [/back|spine|neck/i, "spine"],
  [/joint|knee|arthrit/i, "knee"],
  [/cough|cold|breath|asthma|lung/i, "lungs"],
  [/fever|temperature/i, "thermometer"],
  [/tooth|teeth|gum|dental/i, "tooth"],
  [/head|migraine|stress|sleep|mood|anxiety/i, "brain"],
  [/pregnan|baby|child/i, "baby"],
  [/period|women|pcos/i, "flower"],
  [/eye|vision/i, "eye"],
  [/ear|hearing/i, "ear"],
  [/acne|pimple|skin|rash|itch|hair/i, "skin"],
  [/heart|chest|bp|blood pressure/i, "heart"],
  [/sugar|diabet/i, "glucometer"],
  [/kidney|urine|urinary/i, "kidney"],
  [/liver/i, "liver"],
  [/foot|feet|heel/i, "foot"],
  [/weight|diet|obes/i, "scale"],
];
export function spotForConcern(name: string, icon?: string | null): MedicalSpotName | null {
  for (const [re, spot] of CONCERN_KEYWORDS) if (re.test(name)) return spot;
  return (icon && SPOT_FOR_ICON[icon]) || null;
}
