import { ImageResponse } from "next/og";
import type { YearStat } from "@docbook/business-logic";
import { loadPlatformBranding } from "@/lib/platform-branding";

/** A 1080×1080 share card: title, up to six figures and the brand. Counts only. */
export async function yearCardImage(input: {
  title: string;
  subtitle: string;
  stats: YearStat[];
}) {
  const branding = await loadPlatformBranding();
  const brand = branding.platformName || "Docbook";
  const tones = [
    "#E6F4F1",
    "#EAF2FB",
    "#FDF1E7",
    "#F1EEFB",
    "#FBEDEF",
    "#FDF6E3",
  ];
  const ink = [
    "#0B6B63",
    "#1F5F99",
    "#A4561B",
    "#5B47A8",
    "#A33A4C",
    "#8A6A12",
  ];
  const stats = input.stats
    .filter((s) => s.value !== 0 && s.value !== "–" && s.value !== "0%")
    .slice(0, 6);
  return new ImageResponse(
    <div
      style={{
        width: 1080,
        height: 1080,
        display: "flex",
        flexDirection: "column",
        background: "#FAFBFA",
        padding: 72,
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 30,
          color: "#0B4F54",
          fontWeight: 600,
        }}
      >
        {brand}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 76,
          color: "#14201F",
          fontWeight: 700,
          marginTop: 48,
          lineHeight: 1.1,
        }}
      >
        {input.title}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 32,
          color: "#5B6B69",
          marginTop: 16,
        }}
      >
        {input.subtitle}
      </div>
      <div
        style={{ display: "flex", flexWrap: "wrap", gap: 24, marginTop: 56 }}
      >
        {stats.map((s, i) => (
          <div
            key={s.key}
            style={{
              display: "flex",
              flexDirection: "column",
              width: 444,
              padding: 32,
              borderRadius: 28,
              background: tones[i % tones.length],
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 72,
                fontWeight: 700,
                color: ink[i % ink.length],
              }}
            >
              {String(s.value)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 28,
                color: "#3E4D4B",
                marginTop: 4,
              }}
            >
              {s.label}
            </div>
          </div>
        ))}
      </div>
    </div>,
    {
      width: 1080,
      height: 1080,
      headers: { "cache-control": "private, no-store" },
    },
  );
}
