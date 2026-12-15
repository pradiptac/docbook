import type { ReactNode } from "react";

/** Professional healthcare promo palette (Docbook teal — not purple / cream-terracotta). */
export const PROMO = {
  teal: "#0A3F43",
  tealDeep: "#073235",
  tealMid: "#126066",
  mist: "#F2F7F6",
  paper: "#F7F4EE",
  ink: "#13201F",
  inkSoft: "#4A5A58",
  line: "rgba(19, 32, 31, 0.14)",
  lineLight: "rgba(255, 255, 255, 0.22)",
  accent: "#B7A78A",
  white: "#FFFFFF",
} as const;

export const SERIF = "Georgia, 'Times New Roman', serif";
export const SANS =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

export function Canvas({
  width,
  height,
  children,
  tone = "dark",
}: {
  width: number;
  height: number;
  children: ReactNode;
  tone?: "dark" | "light" | "paper";
}) {
  const bg =
    tone === "light"
      ? PROMO.mist
      : tone === "paper"
        ? PROMO.paper
        : `linear-gradient(155deg, ${PROMO.tealDeep} 0%, ${PROMO.teal} 48%, ${PROMO.tealMid} 100%)`;
  const color = tone === "dark" ? PROMO.white : PROMO.ink;

  return (
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        background: bg,
        color,
        fontFamily: SERIF,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Atmosphere */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          backgroundImage:
            tone === "dark"
              ? `radial-gradient(ellipse 80% 55% at 100% 0%, rgba(183,167,138,0.18), transparent 55%),
                 radial-gradient(ellipse 60% 50% at 0% 100%, rgba(255,255,255,0.08), transparent 50%)`
              : `radial-gradient(ellipse 70% 50% at 100% 0%, rgba(10,63,67,0.06), transparent 55%),
                 radial-gradient(ellipse 50% 40% at 0% 100%, rgba(183,167,138,0.12), transparent 50%)`,
        }}
      />
      {/* Fine frame */}
      <div
        style={{
          position: "absolute",
          inset: 28,
          border: `1px solid ${tone === "dark" ? PROMO.lineLight : PROMO.line}`,
          display: "flex",
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          flex: 1,
          padding: Math.round(Math.min(width, height) * 0.078),
          justifyContent: "space-between",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function BrandRow({
  light = true,
  right,
}: {
  light?: boolean;
  right?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        width: "100%",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div
          style={{
            width: 36,
            height: 36,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: `1.5px solid ${light ? PROMO.accent : PROMO.teal}`,
            color: light ? PROMO.accent : PROMO.teal,
            fontFamily: SANS,
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: 1,
          }}
        >
          Db
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div
            style={{
              fontFamily: SERIF,
              fontSize: 26,
              fontWeight: 600,
              letterSpacing: -0.3,
              color: light ? PROMO.white : PROMO.teal,
              lineHeight: 1,
            }}
          >
            Docbook
          </div>
          <div
            style={{
              fontFamily: SANS,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: 2.4,
              textTransform: "uppercase",
              color: light ? "rgba(255,255,255,0.55)" : PROMO.inkSoft,
            }}
          >
            Healthcare
          </div>
        </div>
      </div>
      {right ? (
        <div
          style={{
            fontFamily: SANS,
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: 1.6,
            textTransform: "uppercase",
            color: light ? "rgba(255,255,255,0.55)" : PROMO.inkSoft,
          }}
        >
          {right}
        </div>
      ) : null}
    </div>
  );
}

export function Eyebrow({
  children,
  light = true,
}: {
  children: ReactNode;
  light?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        fontFamily: SANS,
        fontSize: 15,
        fontWeight: 650,
        letterSpacing: 3.2,
        textTransform: "uppercase",
        color: light ? PROMO.accent : PROMO.tealMid,
      }}
    >
      <div
        style={{
          width: 28,
          height: 1.5,
          background: light ? PROMO.accent : PROMO.tealMid,
          display: "flex",
        }}
      />
      {children}
    </div>
  );
}

export function DisplayName({
  children,
  size = 64,
  light = true,
}: {
  children: ReactNode;
  size?: number;
  light?: boolean;
}) {
  return (
    <div
      style={{
        fontFamily: SERIF,
        fontSize: size,
        fontWeight: 650,
        lineHeight: 1.05,
        letterSpacing: -1.2,
        color: light ? PROMO.white : PROMO.ink,
        maxWidth: "95%",
      }}
    >
      {children}
    </div>
  );
}

export function MetaLine({
  children,
  light = true,
}: {
  children: ReactNode;
  light?: boolean;
}) {
  return (
    <div
      style={{
        fontFamily: SANS,
        fontSize: 26,
        fontWeight: 500,
        lineHeight: 1.35,
        color: light ? "rgba(255,255,255,0.78)" : PROMO.inkSoft,
        maxWidth: "92%",
      }}
    >
      {children}
    </div>
  );
}

export function Hairline({ light = true }: { light?: boolean }) {
  return (
    <div
      style={{
        width: "100%",
        height: 1,
        background: light ? PROMO.lineLight : PROMO.line,
        display: "flex",
        marginTop: 8,
        marginBottom: 8,
      }}
    />
  );
}

export function Monogram({
  initials,
  large = false,
  light = true,
}: {
  initials: string;
  large?: boolean;
  light?: boolean;
}) {
  const size = large ? 168 : 120;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: `1.5px solid ${light ? "rgba(183,167,138,0.55)" : "rgba(10,63,67,0.28)"}`,
        background: light ? "rgba(255,255,255,0.04)" : "rgba(10,63,67,0.04)",
        fontFamily: SERIF,
        fontSize: large ? 56 : 42,
        fontWeight: 600,
        letterSpacing: -1,
        color: light ? PROMO.paper : PROMO.teal,
      }}
    >
      {initials.slice(0, 2).toUpperCase()}
    </div>
  );
}

export function FooterBar({
  cta,
  url,
  light = true,
}: {
  cta: string;
  url: string;
  light?: boolean;
}) {
  const host = url.replace(/^https?:\/\//, "").split("?")[0];
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        width: "100%",
        gap: 24,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "18px 28px",
          background: light ? PROMO.paper : PROMO.teal,
          color: light ? PROMO.ink : PROMO.white,
          fontFamily: SANS,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: 0.4,
        }}
      >
        {cta}
      </div>
      <div
        style={{
          fontFamily: SANS,
          fontSize: 18,
          fontWeight: 500,
          color: light ? "rgba(255,255,255,0.55)" : PROMO.inkSoft,
          maxWidth: 420,
          textAlign: "right",
        }}
      >
        {host}
      </div>
    </div>
  );
}

export function StatBlock({
  label,
  value,
  light = true,
}: {
  label: string;
  value: string;
  light?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        padding: "22px 26px",
        border: `1px solid ${light ? PROMO.lineLight : PROMO.line}`,
        background: light ? "rgba(255,255,255,0.05)" : "rgba(10,63,67,0.03)",
        minWidth: 200,
      }}
    >
      <div
        style={{
          fontFamily: SANS,
          fontSize: 13,
          fontWeight: 650,
          letterSpacing: 2.2,
          textTransform: "uppercase",
          color: light ? PROMO.accent : PROMO.tealMid,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: SERIF,
          fontSize: 44,
          fontWeight: 650,
          letterSpacing: -0.8,
          color: light ? PROMO.white : PROMO.ink,
          lineHeight: 1.05,
        }}
      >
        {value}
      </div>
    </div>
  );
}

export function initialsFromName(name: string): string {
  return name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
