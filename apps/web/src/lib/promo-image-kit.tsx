import type { ReactNode } from "react";

/**
 * Hallmark · shape: kept · genre: editorial · theme: Dose (deal 1/3) · redesign: polish
 * hero: kept · imagery: none · signature: quiet monogram + plain type · dose: white
 * critique: P3 H2 E2 S2 R2 V2 · weakest: tracked labels, fixed · v2.0.0
 */

export const PROMO = {
  teal: "#0A3F43",
  tealDeep: "#073235",
  tealMid: "#126066",
  mist: "#F2F7F6",
  paper: "#F7F4EE",
  ink: "#13201F",
  inkSoft: "#4A5A58",
  line: "rgba(19, 32, 31, 0.14)",
  lineLight: "rgba(255, 255, 255, 0.18)",
  accent: "#1F7A6B",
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
        : PROMO.teal;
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
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          flex: 1,
          padding: Math.round(Math.min(width, height) * 0.08),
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
  brandName = "Docbook",
}: {
  light?: boolean;
  right?: string;
  brandName?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline",
        width: "100%",
      }}
    >
      <div
        style={{
          fontFamily: SERIF,
          fontSize: 28,
          fontWeight: 600,
          letterSpacing: -0.4,
          color: light ? PROMO.white : PROMO.teal,
        }}
      >
        {brandName}
      </div>
      {right ? (
        <div
          style={{
            display: "flex",
            fontFamily: SANS,
            fontSize: 18,
            fontWeight: 500,
            color: light ? "rgba(255,255,255,0.7)" : PROMO.inkSoft,
          }}
        >
          {right}
        </div>
      ) : null}
    </div>
  );
}

export function SoftLabel({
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
        fontFamily: SANS,
        fontSize: 18,
        fontWeight: 500,
        color: light ? "rgba(255,255,255,0.72)" : PROMO.inkSoft,
      }}
    >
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
        display: "flex",
        fontFamily: SERIF,
        fontSize: size,
        fontWeight: 650,
        lineHeight: 1.05,
        letterSpacing: -1.1,
        color: light ? PROMO.white : PROMO.ink,
        maxWidth: "95%",
        overflowWrap: "break-word",
        minWidth: 0,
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
        display: "flex",
        fontFamily: SANS,
        fontSize: 24,
        fontWeight: 500,
        lineHeight: 1.4,
        color: light ? "rgba(255,255,255,0.78)" : PROMO.inkSoft,
        maxWidth: "92%",
      }}
    >
      {children}
    </div>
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
  const size = large ? 152 : 112;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: light ? "rgba(255,255,255,0.08)" : "rgba(10,63,67,0.06)",
        fontFamily: SERIF,
        fontSize: large ? 48 : 36,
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
          padding: "16px 26px",
          background: light ? PROMO.paper : PROMO.teal,
          color: light ? PROMO.ink : PROMO.white,
          fontFamily: SANS,
          fontSize: 20,
          fontWeight: 650,
        }}
      >
        {cta}
      </div>
      <div
        style={{
          fontFamily: SANS,
          fontSize: 16,
          fontWeight: 500,
          color: light ? "rgba(255,255,255,0.55)" : PROMO.inkSoft,
          maxWidth: 400,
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
        padding: "20px 24px",
        background: light ? "rgba(255,255,255,0.08)" : "rgba(10,63,67,0.05)",
        minWidth: 200,
      }}
    >
      <div
        style={{
          fontFamily: SANS,
          fontSize: 16,
          fontWeight: 500,
          color: light ? "rgba(255,255,255,0.65)" : PROMO.inkSoft,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: SERIF,
          fontSize: 40,
          fontWeight: 650,
          letterSpacing: -0.6,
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
