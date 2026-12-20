import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Calm medical illustrations in one flat style: soft teal, mint, sky and
 * peach on white, never blood, needles or anything alarming. All share a
 * 240×180 canvas, a soft backdrop disc and a ground shadow. Each plays one
 * short entrance (pieces rise in, a line draws, a pin drops) and then rests;
 * reduced motion shows the finished picture (see "Medical art" in
 * globals.css). Decorative: always aria-hidden, the page text says the rest.
 */

const C = {
  teal: "#0e7c74",
  tealDark: "#0b4f4a",
  mint: "#dcf1ec",
  mint2: "#bfe6dc",
  sky: "#e3edfb",
  sky2: "#a9c8ee",
  peach: "#fde5df",
  coral: "#ef8b7c",
  sun: "#ffe08a",
  white: "#ffffff",
  line: "rgb(15 42 40 / 0.14)",
  ink: "#0f2a28",
};

export type MedicalArtName =
  | "doctor"
  | "clinic"
  | "calendar"
  | "video"
  | "lab"
  | "library"
  | "chat"
  | "find"
  | "map"
  | "pills"
  | "shield"
  | "app"
  | "writing"
  | "compass"
  | "empty";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

function Base({ disc, children }: { disc: string; children: ReactNode }) {
  return (
    <>
      <circle cx="120" cy="88" r="74" fill={disc} />
      <ellipse cx="120" cy="163" rx="76" ry="6" fill={C.ink} opacity="0.07" />
      {children}
    </>
  );
}

function Plus({ x, y, s = 5, color = C.teal, delay = 0 }: { x: number; y: number; s?: number; color?: string; delay?: number }) {
  return (
    <path
      className="db-art-pop"
      style={d(delay)}
      d={`M${x - s} ${y}H${x + s}M${x} ${y - s}V${y + s}`}
      stroke={color}
      strokeOpacity="0.55"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
  );
}

function Heart({ x, y, s = 1, fill = C.coral }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 8C-9 1-11-6-6-9c3-2 5-1 6 2c1-3 3-4 6-2c5 3 3 10-6 17z"
      fill={fill}
    />
  );
}

const draw = (delay: number) => ({ className: "db-art-draw", pathLength: 1, style: d(delay) });

const SCENES: Record<MedicalArtName, () => ReactNode> = {
  doctor: () => (
    <Base disc={C.mint}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="74" y="40" width="84" height="114" rx="12" fill={C.white} stroke={C.line} />
        <rect x="98" y="31" width="36" height="17" rx="6" fill={C.teal} />
        <rect x="90" y="66" width="52" height="7" rx="3.5" fill={C.mint2} />
        <rect x="90" y="82" width="38" height="7" rx="3.5" fill={C.mint2} />
        <rect x="90" y="98" width="46" height="7" rx="3.5" fill={C.mint2} />
        <Heart x={104} y={126} s={1.1} />
      </g>
      <path {...draw(350)} d="M150 46v14c0 12 8 18 18 18s18-6 18-18V46" fill="none" stroke={C.tealDark} strokeWidth="4" strokeLinecap="round" />
      <path {...draw(650)} d="M168 78v26c0 18-12 30-30 30" fill="none" stroke={C.tealDark} strokeWidth="4" strokeLinecap="round" />
      <circle className="db-art-pop" style={d(950)} cx="134" cy="134" r="9" fill={C.white} stroke={C.tealDark} strokeWidth="4" />
      <Plus x={52} y={56} delay={600} />
      <Plus x={196} y={124} s={4} color={C.coral} delay={750} />
    </Base>
  ),
  clinic: () => (
    <Base disc={C.sky}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="64" y="72" width="112" height="82" rx="8" fill={C.white} stroke={C.line} />
        <rect x="58" y="62" width="124" height="16" rx="6" fill={C.teal} />
        {[78, 146].map((x) =>
          [88, 112].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="18" height="14" rx="3" fill={C.sky} />),
        )}
        <rect x="108" y="118" width="24" height="36" rx="4" fill={C.mint2} />
      </g>
      <g className="db-art-pop" style={d(250)}>
        <circle cx="120" cy="44" r="17" fill={C.white} stroke={C.teal} strokeWidth="3" />
        <path d="M120 35v18M111 44h18" stroke={C.coral} strokeWidth="4" strokeLinecap="round" />
      </g>
      <g className="db-art-pop" style={d(450)}>
        <rect x="42" y="124" width="5" height="30" rx="2" fill={C.tealDark} opacity="0.5" />
        <circle cx="44" cy="118" r="15" fill={C.mint2} />
        <circle cx="196" cy="146" r="9" fill={C.mint2} />
      </g>
      <Plus x={188} y={58} delay={650} />
    </Base>
  ),
  calendar: () => (
    <Base disc={C.mint}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="56" y="44" width="112" height="104" rx="12" fill={C.white} stroke={C.line} />
        <path d="M56 56a12 12 0 0 1 12-12h88a12 12 0 0 1 12 12v14H56z" fill={C.teal} />
        <rect x="80" y="36" width="6" height="16" rx="3" fill={C.tealDark} />
        <rect x="138" y="36" width="6" height="16" rx="3" fill={C.tealDark} />
        {[0, 1, 2, 3].map((c) =>
          [0, 1, 2].map((r) =>
            c === 2 && r === 1 ? null : (
              <circle key={`${c}${r}`} cx={78 + c * 22} cy={90 + r * 20} r="6" fill={C.mint} />
            ),
          ),
        )}
      </g>
      <circle className="db-art-pop" style={d(350)} cx="122" cy="110" r="10" fill={C.teal} />
      <path {...draw(600)} d="M117 110.5l3.5 3.5 6.5-7" fill="none" stroke={C.white} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <g className="db-art-pop" style={d(500)}>
        <circle cx="176" cy="128" r="24" fill={C.peach} stroke={C.white} strokeWidth="4" />
        <path d="M176 114v14l9 6" fill="none" stroke={C.coral} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <Plus x={44} y={70} delay={700} />
    </Base>
  ),
  video: () => (
    <Base disc={C.sky}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="86" y="26" width="72" height="130" rx="14" fill={C.tealDark} />
        <rect x="92" y="34" width="60" height="104" rx="9" fill={C.sky} />
        <circle cx="122" cy="74" r="13" fill={C.peach} />
        <path d="M100 116c0-16 10-24 22-24s22 8 22 24z" fill={C.white} />
        <path d="M114 96v8c0 5 4 8 8 8s8-3 8-8v-8" fill="none" stroke={C.teal} strokeWidth="2.5" strokeLinecap="round" />
        <rect x="132" y="116" width="16" height="18" rx="4" fill={C.mint2} />
        <circle cx="122" cy="147" r="4" fill={C.mint2} />
      </g>
      <g className="db-art-pop" style={d(350)}>
        <rect x="34" y="54" width="48" height="30" rx="10" fill={C.white} stroke={C.line} />
        <path d="M46 84l-4 10 12-10" fill={C.white} />
        {[48, 58, 68].map((x) => (
          <circle key={x} cx={x} cy="69" r="3" fill={C.teal} />
        ))}
      </g>
      <g className="db-art-pop" style={d(550)}>
        <circle cx="182" cy="114" r="15" fill={C.teal} />
        <path d="M175 109h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM186 112l5-3v10l-5-3" fill={C.white} />
      </g>
      <Plus x={192} y={54} color={C.coral} delay={700} />
    </Base>
  ),
  lab: () => (
    <Base disc={C.mint}>
      {[
        { x: 78, h: 44, fill: C.mint2 },
        { x: 106, h: 60, fill: C.sky2 },
        { x: 134, h: 36, fill: C.coral },
      ].map((t, i) => (
        <g key={t.x}>
          <rect x={t.x} y="52" width="18" height="76" rx="9" fill={C.white} stroke={C.line} />
          <rect
            className="db-art-fill"
            style={d(250 + i * 150)}
            x={t.x + 3}
            y={125 - t.h}
            width="12"
            height={t.h}
            rx="6"
            fill={t.fill}
            opacity={t.fill === C.coral ? 0.75 : 1}
          />
        </g>
      ))}
      <rect className="db-art-pop" style={d(0)} x="64" y="118" width="98" height="14" rx="5" fill={C.teal} />
      <rect x="70" y="132" width="6" height="22" rx="2" fill={C.tealDark} />
      <rect x="150" y="132" width="6" height="22" rx="2" fill={C.tealDark} />
      <g className="db-art-pop" style={d(600)}>
        <path d="M176 70h16M180 70v20l14 28a6 6 0 0 1-5 9h-24a6 6 0 0 1-5-9l14-28V70" fill={C.white} stroke={C.line} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M168 112h28l2 4a6 6 0 0 1-5 9h-22a6 6 0 0 1-5-9z" fill={C.mint2} />
      </g>
      <Plus x={52} y={64} delay={800} />
    </Base>
  ),
  library: () => (
    <Base disc={C.peach}>
      <g className="db-art-pop" style={d(0)}>
        <path d="M120 66c-16-10-42-12-60-6v82c18-6 44-4 60 6z" fill={C.white} stroke={C.line} />
        <path d="M120 66c16-10 42-12 60-6v82c-18-6-44-4-60 6z" fill={C.white} stroke={C.line} />
        <path d="M120 66v82" stroke={C.teal} strokeWidth="2.5" />
        {[84, 98, 112].map((y) => (
          <g key={y}>
            <rect x="72" y={y} width="36" height="5" rx="2.5" fill={C.mint2} />
            <rect x="132" y={y} width="36" height="5" rx="2.5" fill={C.sky} />
          </g>
        ))}
      </g>
      <g className="db-art-pop" style={d(400)}>
        <Heart x={120} y={44} s={1.7} />
      </g>
      <g className="db-art-pop" style={d(600)}>
        <path d="M190 130c0-14 6-24 16-28-2 12-8 22-16 28z" fill={C.mint2} />
        <path d="M190 130c-2-10 0-18 6-24" fill="none" stroke={C.teal} strokeWidth="2" strokeLinecap="round" />
      </g>
      <Plus x={46} y={60} delay={750} />
    </Base>
  ),
  chat: () => (
    <Base disc={C.mint}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="42" y="44" width="104" height="56" rx="16" fill={C.white} stroke={C.line} />
        <path d="M62 100l-6 14 18-14" fill={C.white} />
        <rect x="58" y="62" width="64" height="7" rx="3.5" fill={C.mint2} />
        <rect x="58" y="76" width="44" height="7" rx="3.5" fill={C.mint2} />
      </g>
      <g className="db-art-pop" style={d(350)}>
        <rect x="98" y="92" width="100" height="54" rx="16" fill={C.teal} />
        <path d="M178 146l6 12-18-12" fill={C.teal} />
        <circle cx="122" cy="119" r="11" fill={C.white} />
        <path d="M122 113v12M116 119h12" stroke={C.coral} strokeWidth="3" strokeLinecap="round" />
        <rect x="140" y="110" width="44" height="6" rx="3" fill={C.mint2} opacity="0.85" />
        <rect x="140" y="122" width="30" height="6" rx="3" fill={C.mint2} opacity="0.85" />
      </g>
      <Plus x={196} y={58} color={C.coral} delay={650} />
    </Base>
  ),
  find: () => (
    <Base disc={C.peach}>
      <g className="db-art-pop" style={d(0)}>
        <path d="M104 142C58 112 52 78 76 62c15-10 26-3 28 8c2-11 13-18 28-8c24 16 18 50-28 80z" fill={C.white} stroke={C.coral} strokeWidth="3" />
      </g>
      <g className="db-art-pop" style={d(300)}>
        <circle cx="146" cy="84" r="30" fill={C.sky} fillOpacity="0.55" stroke={C.tealDark} strokeWidth="6" />
        <path d="M168 106l22 22" stroke={C.tealDark} strokeWidth="10" strokeLinecap="round" />
      </g>
      <path {...draw(650)} d="M122 86h10l5-10 7 20 5-14 3 4h10" fill="none" stroke={C.teal} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <Plus x={52} y={56} delay={800} />
    </Base>
  ),
  map: () => (
    <Base disc={C.sky}>
      <g className="db-art-pop" style={d(0)}>
        <path d="M46 62l48-14v92l-48 14z" fill={C.white} stroke={C.line} />
        <path d="M94 48l52 14v92l-52-14z" fill={C.mint} stroke={C.line} />
        <path d="M146 62l48-14v92l-48 14z" fill={C.white} stroke={C.line} />
      </g>
      <path {...draw(400)} d="M70 128c20-6 22-36 50-30s30-32 52-40" fill="none" stroke={C.teal} strokeWidth="3" strokeLinecap="round" strokeDasharray="0" />
      <g className="db-art-drop" style={d(800)}>
        <path d="M172 58c0-10-7-16-14-16s-14 6-14 16c0 10 14 24 14 24s14-14 14-24z" transform="translate(14 -8)" fill={C.coral} />
        <circle cx="172" cy="48" r="5" fill={C.white} />
      </g>
      <g className="db-art-drop" style={d(600)}>
        <path d="M84 116c0-8-6-13-11-13s-11 5-11 13c0 8 11 19 11 19s11-11 11-19z" fill={C.teal} transform="translate(-3 0)" />
        <circle cx="70" cy="115" r="4" fill={C.white} />
      </g>
    </Base>
  ),
  pills: () => (
    <Base disc={C.mint}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="70" y="58" width="64" height="94" rx="12" fill={C.white} stroke={C.line} />
        <rect x="64" y="42" width="76" height="22" rx="7" fill={C.teal} />
        <rect x="80" y="84" width="44" height="40" rx="6" fill={C.mint} />
        <path d="M102 94v20M92 104h20" stroke={C.teal} strokeWidth="4" strokeLinecap="round" />
      </g>
      <g className="db-art-pop" style={d(350)} transform="rotate(-35 170 110)">
        <rect x="146" y="100" width="48" height="20" rx="10" fill={C.white} stroke={C.line} />
        <path d="M156 100h14v20h-14a10 10 0 0 1 0-20z" fill={C.coral} opacity="0.8" />
      </g>
      <circle className="db-art-pop" style={d(500)} cx="168" cy="146" r="8" fill={C.sky2} />
      <circle className="db-art-pop" style={d(600)} cx="188" cy="142" r="6" fill={C.sun} />
      <Plus x={48} y={64} delay={700} />
    </Base>
  ),
  shield: () => (
    <Base disc={C.mint}>
      <g className="db-art-pop" style={d(0)}>
        <path d="M120 30l46 16v38c0 32-20 54-46 66c-26-12-46-34-46-66V46z" fill={C.white} stroke={C.teal} strokeWidth="3" strokeLinejoin="round" />
        <path d="M120 44l34 12v28c0 24-14 40-34 50c-20-10-34-26-34-50V56z" fill={C.mint2} />
      </g>
      <circle className="db-art-pop" style={d(300)} cx="120" cy="88" r="18" fill={C.teal} />
      <path {...draw(550)} d="M111 88.5l6 6 12-13" fill="none" stroke={C.white} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <Plus x={52} y={62} delay={650} />
      <Plus x={190} y={122} s={4} color={C.coral} delay={800} />
    </Base>
  ),
  app: () => (
    <Base disc={C.peach}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="80" y="24" width="80" height="134" rx="16" fill={C.tealDark} />
        <rect x="87" y="34" width="66" height="112" rx="10" fill={C.white} />
        {[
          [94, 44, C.teal],
          [124, 44, C.mint2],
          [94, 74, C.peach],
          [124, 74, C.sky],
          [94, 104, C.sun],
          [124, 104, C.mint],
        ].map(([x, y, f]) => (
          <rect key={`${x}${y}`} x={x as number} y={y as number} width="22" height="22" rx="6" fill={f as string} />
        ))}
      </g>
      <g className="db-art-drop" style={d(450)}>
        <circle cx="178" cy="122" r="18" fill={C.teal} />
        <path d="M178 112v16M171 122l7 7 7-7" fill="none" stroke={C.white} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <Plus x={52} y={66} delay={700} />
    </Base>
  ),
  writing: () => (
    <Base disc={C.sky}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="64" y="38" width="92" height="116" rx="10" fill={C.white} stroke={C.line} />
      </g>
      {[60, 76, 92, 108].map((y, i) => (
        <path key={y} {...draw(250 + i * 140)} d={`M80 ${y}h${i % 2 ? 44 : 60}`} stroke={C.mint2} strokeWidth="6" strokeLinecap="round" />
      ))}
      <Heart x={92} y={128} s={1.1} />
      <g className="db-art-pop" style={d(700)} transform="rotate(35 172 98)">
        <rect x="164" y="48" width="16" height="82" rx="4" fill={C.sun} />
        <rect x="164" y="48" width="16" height="12" rx="4" fill={C.coral} />
        <path d="M164 130h16l-8 16z" fill={C.peach} />
        <path d="M169 140h6l-3 6z" fill={C.tealDark} />
      </g>
    </Base>
  ),
  compass: () => (
    <Base disc={C.sky}>
      <g className="db-art-pop" style={d(0)}>
        <circle cx="120" cy="90" r="52" fill={C.white} stroke={C.teal} strokeWidth="4" />
        <circle cx="120" cy="90" r="40" fill="none" stroke={C.line} strokeDasharray="2 8" strokeLinecap="round" />
        {[0, 90, 180, 270].map((a) => (
          <rect key={a} x="118" y="42" width="4" height="10" rx="2" fill={C.tealDark} transform={`rotate(${a} 120 90)`} />
        ))}
      </g>
      <g className="db-art-swing" style={d(300)}>
        <path d="M120 56l10 34h-20z" fill={C.coral} />
        <path d="M120 124l10-34h-20z" fill={C.teal} />
        <circle cx="120" cy="90" r="5" fill={C.white} stroke={C.tealDark} strokeWidth="2" />
      </g>
      <Plus x={190} y={56} delay={700} />
      <Plus x={52} y={130} s={4} color={C.coral} delay={850} />
    </Base>
  ),
  empty: () => (
    <Base disc={C.mint}>
      <g className="db-art-pop" style={d(0)}>
        <rect x="80" y="42" width="80" height="108" rx="12" fill={C.white} stroke={C.line} />
        <rect x="102" y="34" width="36" height="16" rx="6" fill={C.teal} />
        {[70, 86, 102].map((y, i) => (
          <rect key={y} x="94" y={y} width={[52, 36, 44][i]} height="7" rx="3.5" fill={C.mint} />
        ))}
      </g>
      <g className="db-art-pop" style={d(300)}>
        <path d="M168 136c0-14 6-24 16-28-2 12-8 22-16 28z" fill={C.mint2} />
        <path d="M168 136c-2-10 0-18 6-24" fill="none" stroke={C.teal} strokeWidth="2" strokeLinecap="round" />
      </g>
      <Plus x={58} y={66} delay={500} />
    </Base>
  ),
};

export function MedicalArt({ name, className }: { name: MedicalArtName; className?: string }) {
  return (
    <svg viewBox="0 0 240 180" className={cn("db-art h-auto w-full", className)} aria-hidden focusable="false">
      {SCENES[name]()}
    </svg>
  );
}
