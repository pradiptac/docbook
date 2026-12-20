"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Ten looping medical motion graphics in the site's calm palette. They
 * play only while on screen and sit still for visitors who ask for reduced
 * motion (globals.css, "Medical motion"). Nothing alarming: no needles,
 * blood or sirens. Decorative: aria-hidden.
 */

const C = {
  teal: "#0e7c74",
  dark: "#0b4f4a",
  mint: "#dcf1ec",
  mint2: "#bfe6dc",
  glow: "#7fe0c8",
  sky: "#e3edfb",
  sky2: "#a9c8ee",
  peach: "#fde5df",
  peach2: "#f7c3b5",
  coral: "#ef8b7c",
  pink: "#f4b6c2",
  rose: "#e98a9a",
  sun: "#ffe08a",
  white: "#ffffff",
  line: "rgb(15 42 40 / 0.14)",
  ink: "#0f2a28",
};

import type { MotionName } from "./medical-motion-names";
export type { MotionName } from "./medical-motion-names";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const r = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Base({ disc, children }: { disc: string; children: ReactNode }) {
  return (
    <>
      <circle cx="120" cy="88" r="74" fill={disc} />
      <ellipse cx="120" cy="163" rx="76" ry="6" fill={C.ink} opacity="0.07" />
      {children}
    </>
  );
}

const SCENES: Record<MotionName, () => ReactNode> = {
  // 1. A heart beats while the ECG line runs across a monitor.
  heartbeat: () => (
    <Base disc={C.peach}>
      <rect x="40" y="96" width="160" height="56" rx="12" fill={C.dark} />
      <rect x="46" y="102" width="148" height="44" rx="8" fill="#123f3b" />
      <path
        className="db-mo-trace"
        pathLength={1}
        d="M50 124h34l6-12 8 26 8-22 5 8h18l6-12 8 26 8-22 5 8h28"
        fill="none"
        stroke={C.glow}
        strokeWidth="2.5"
        {...r}
      />
      <g className="db-mo-beat">
        <path d="M120 88C92 70 86 52 95 42c8-9 19-6 25 3c6-9 17-12 25-3c9 10 3 28-25 46z" fill={C.coral} />
        <path d="M102 50c-3 3-4 7-3 11" fill="none" stroke={C.white} strokeWidth="3" opacity="0.6" {...r} />
      </g>
      <circle className="db-mo-ping" cx="120" cy="62" r="34" fill="none" stroke={C.coral} strokeWidth="2" />
    </Base>
  ),

  // 2. Lungs fill and empty; little air dots drift up the windpipe.
  breathing: () => (
    <Base disc={C.sky}>
      <path d="M120 30v40" stroke={C.sky2} strokeWidth="7" {...r} />
      <path d="M120 66l-12 12M120 66l12 12" stroke={C.sky2} strokeWidth="5" {...r} />
      <g className="db-mo-breathe">
        <path d="M108 54c-22 0-36 26-36 52c0 14 9 22 22 22c13 0 18-8 18-22V58z" fill={C.peach2} />
        <path d="M132 54c22 0 36 26 36 52c0 14-9 22-22 22c-13 0-18-8-18-22V58z" fill={C.peach2} />
        <path d="M86 98c4 9 9 14 16 14M154 98c-4 9-9 14-16 14" fill="none" stroke={C.coral} strokeWidth="2.5" opacity="0.5" {...r} />
      </g>
      {[0, 900, 1800].map((ms, i) => (
        <circle key={ms} className="db-mo-air" style={d(ms)} cx={114 + i * 6} cy="40" r="3.5" fill={C.white} />
      ))}
    </Base>
  ),

  // 3. A DNA helix turns: each rung narrows and widens in sequence.
  dna: () => (
    <Base disc={C.mint}>
      {Array.from({ length: 9 }, (_, i) => {
        const y = 28 + i * 14;
        return (
          <g key={y} className="db-mo-rung" style={d(i * 180)}>
            <path d={`M92 ${y}h56`} stroke={C.sky2} strokeWidth="4" {...r} />
            <circle cx="92" cy={y} r="6" fill={C.teal} />
            <circle cx="148" cy={y} r="6" fill={C.coral} />
          </g>
        );
      })}
    </Base>
  ),

  // 4. Test tubes in a rack; bubbles rise and fade in each.
  labBubbles: () => (
    <Base disc={C.mint}>
      {[
        { x: 82, fill: C.mint2, top: 70 },
        { x: 112, fill: C.sky2, top: 56 },
        { x: 142, fill: C.peach2, top: 80 },
      ].map((t, i) => (
        <g key={t.x}>
          <rect x={t.x} y="36" width="18" height="96" rx="9" fill={C.white} stroke={C.line} strokeWidth="1.5" />
          <rect className="db-mo-level" style={d(i * 500)} x={t.x + 3} y={t.top} width="12" height={128 - t.top} rx="6" fill={t.fill} />
          {[0, 700, 1400].map((ms, j) => (
            <circle
              key={ms}
              className="db-mo-bubble"
              style={d(ms + i * 350)}
              cx={t.x + 6 + j * 3}
              cy="120"
              r={2 + (j % 2)}
              fill={C.white}
            />
          ))}
        </g>
      ))}
      <rect x="70" y="118" width="102" height="12" rx="5" fill={C.teal} />
      <rect x="76" y="130" width="6" height="26" rx="2" fill={C.dark} />
      <rect x="160" y="130" width="6" height="26" rx="2" fill={C.dark} />
    </Base>
  ),

  // 5. A bell rings on the pill bottle and a tablet hops into the tray.
  pillReminder: () => (
    <Base disc={C.peach}>
      <rect x="88" y="44" width="56" height="16" rx="5" fill={C.teal} />
      <rect x="92" y="58" width="48" height="74" rx="10" fill={C.sun} />
      <rect x="92" y="76" width="48" height="32" fill={C.white} />
      <path d="M108 92h16M116 84v16" stroke={C.teal} strokeWidth="4" {...r} />
      <rect x="70" y="140" width="92" height="12" rx="6" fill={C.mint2} />
      <g className="db-mo-hop">
        <rect x="150" y="116" width="22" height="10" rx="5" fill={C.white} stroke={C.line} strokeWidth="1.5" />
        <path d="M150 121a5 5 0 0 1 5-5h6v10h-6a5 5 0 0 1-5-5z" fill={C.coral} opacity="0.8" />
      </g>
      <g className="db-mo-bell">
        <path d="M164 46a14 14 0 0 1 14 14v10l5 6h-38l5-6V60a14 14 0 0 1 14-14z" fill={C.white} stroke={C.teal} strokeWidth="3" {...r} />
        <circle cx="164" cy="80" r="4" fill={C.teal} />
      </g>
      <path className="db-mo-ring" d="M186 50c4 4 5 10 3 15M142 50c-4 4-5 10-3 15" fill="none" stroke={C.coral} strokeWidth="2.5" {...r} />
    </Base>
  ),

  // 6. A doctor on a phone call: voice rings pulse and chat dots type.
  videoCall: () => (
    <Base disc={C.sky}>
      <rect x="86" y="22" width="68" height="132" rx="14" fill={C.dark} />
      <rect x="92" y="30" width="56" height="106" rx="9" fill={C.sky} />
      <circle cx="120" cy="70" r="13" fill={C.peach} />
      <path d="M98 112c0-16 10-24 22-24s22 8 22 24z" fill={C.white} />
      <path d="M112 94v8c0 5 4 8 8 8s8-3 8-8v-8" fill="none" stroke={C.teal} strokeWidth="2.5" {...r} />
      <circle cx="120" cy="146" r="4" fill={C.mint2} />
      {[0, 600, 1200].map((ms) => (
        <circle key={ms} className="db-mo-wave" style={d(ms)} cx="120" cy="70" r="20" fill="none" stroke={C.teal} strokeWidth="2" />
      ))}
      <rect x="36" y="52" width="46" height="28" rx="10" fill={C.white} stroke={C.line} />
      {[0, 200, 400].map((ms, i) => (
        <circle key={ms} className="db-mo-dot" style={d(ms)} cx={49 + i * 10} cy="66" r="3.5" fill={C.teal} />
      ))}
      <circle cx="184" cy="114" r="15" fill={C.teal} />
      <path d="M177 109h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM188 112l5-3v10l-5-3" fill={C.white} />
    </Base>
  ),

  // 7. Calendar: a highlight steps across the days, then a tick lands.
  calendarBook: () => (
    <Base disc={C.mint}>
      <rect x="56" y="40" width="128" height="112" rx="12" fill={C.white} stroke={C.line} />
      <path d="M56 52a12 12 0 0 1 12-12h104a12 12 0 0 1 12 12v14H56z" fill={C.teal} />
      <rect x="82" y="32" width="6" height="16" rx="3" fill={C.dark} />
      <rect x="152" y="32" width="6" height="16" rx="3" fill={C.dark} />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={80 + (i % 4) * 27} cy={88 + Math.floor(i / 4) * 22} r="7" fill={C.mint} />
      ))}
      <circle className="db-mo-seek" cx="80" cy="88" r="9" fill={C.mint2} />
      <g className="db-mo-tick">
        <circle cx="134" cy="110" r="11" fill={C.teal} />
        <path d="M128.5 110.5l4 4 7-8" fill="none" stroke={C.white} strokeWidth="3" {...r} />
      </g>
    </Base>
  ),

  // 8. A fever comes down: the thermometer level falls from warm to cool.
  feverCool: () => (
    <Base disc={C.peach}>
      <rect x="108" y="24" width="24" height="106" rx="12" fill={C.white} stroke={C.line} strokeWidth="1.5" />
      <rect className="db-mo-mercury" x="115" y="36" width="10" height="100" rx="5" />
      <circle className="db-mo-bulb" cx="120" cy="136" r="18" />
      <circle cx="114" cy="130" r="4" fill={C.white} opacity="0.6" />
      {[44, 60, 76, 92, 108].map((y) => (
        <path key={y} d={`M134 ${y}h8`} stroke={C.dark} strokeWidth="2" opacity="0.35" {...r} />
      ))}
      <g className="db-mo-sun">
        <circle cx="68" cy="58" r="12" fill={C.sun} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <path key={a} d="M68 38v-6" stroke={C.sun} strokeWidth="3" transform={`rotate(${a} 68 58)`} {...r} />
        ))}
      </g>
      <g className="db-mo-drop">
        <path d="M172 52c0 0-12 14-12 22a12 12 0 0 0 24 0c0-8-12-22-12-22z" fill={C.sky2} />
        <circle cx="168" cy="76" r="3" fill={C.white} opacity="0.7" />
      </g>
    </Base>
  ),

  // 9. Under the microscope lens a cell gently divides in two.
  microscope: () => (
    <Base disc={C.sky}>
      <circle cx="120" cy="84" r="58" fill={C.white} stroke={C.teal} strokeWidth="5" />
      <circle cx="120" cy="84" r="50" fill="#f3fbf8" />
      <g className="db-mo-split-l">
        <circle cx="120" cy="84" r="20" fill={C.mint2} />
        <circle cx="120" cy="84" r="7" fill={C.teal} opacity="0.7" />
      </g>
      <g className="db-mo-split-r">
        <circle cx="120" cy="84" r="20" fill={C.mint2} />
        <circle cx="120" cy="84" r="7" fill={C.teal} opacity="0.7" />
      </g>
      {[
        [88, 56, 6, C.pink],
        [154, 110, 7, C.sun],
        [150, 58, 4, C.sky2],
        [86, 114, 5, C.peach2],
      ].map(([cx, cy, rr, f], i) => (
        <circle key={i} className="db-mo-float" style={d(i * 600)} cx={cx as number} cy={cy as number} r={rr as number} fill={f as string} />
      ))}
      <path d="M164 128l22 22" stroke={C.dark} strokeWidth="10" {...r} />
    </Base>
  ),

  // 10. A calm brain: signals glow along its paths one after another.
  brainCalm: () => (
    <Base disc={C.mint}>
      <path d="M120 40c-8-8-24-8-30 2c-12 0-18 12-14 22c-8 8-6 22 4 28c0 12 12 20 24 16c6 8 16 8 16 0z" fill={C.pink} />
      <path d="M120 40c8-8 24-8 30 2c12 0 18 12 14 22c8 8 6 22-4 28c0 12-12 20-24 16c-6 8-16 8-16 0z" fill="#f0a3b4" />
      <path d="M120 40v68" stroke={C.rose} strokeWidth="2.5" {...r} />
      <rect x="113" y="106" width="14" height="22" rx="7" fill={C.peach2} />
      {[
        "M90 62c6 0 10 4 10 10",
        "M84 86c8-2 14 2 16 8",
        "M150 62c-6 0-10 4-10 10",
        "M156 86c-8-2-14 2-16 8",
      ].map((p, i) => (
        <path key={p} className="db-mo-signal" style={d(i * 500)} pathLength={1} d={p} fill="none" stroke={C.white} strokeWidth="3" {...r} />
      ))}
      {[
        [100, 72],
        [100, 94],
        [140, 72],
        [140, 94],
      ].map(([cx, cy], i) => (
        <circle key={i} className="db-mo-spark" style={d(i * 500 + 400)} cx={cx} cy={cy} r="4" fill={C.sun} />
      ))}
    </Base>
  ),
};

/** Plays its loop only while at least a third of it is on screen. */
export function MedicalMotion({ name, className }: { name: MotionName; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setPlaying(e.isIntersecting), { threshold: 0.33 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const draw = SCENES[name];
  if (!draw) return null;
  return (
    <svg
      ref={ref}
      viewBox="0 0 240 180"
      className={cn("db-mo h-auto w-full", playing && "is-playing", className)}
      aria-hidden
      focusable="false"
    >
      {draw()}
    </svg>
  );
}
