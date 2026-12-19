import type { CSSProperties } from "react";
import { BadgeCheck, CalendarCheck2, HeartPulse, Stethoscope } from "lucide-react";
import { HeroBookingCard, HeroHeartPulse } from "@/components/marketing/home-illustrations";

/** Skeleton text bar used inside decorative cards (no words, so no translation). */
function Bar({ w, tone = "ink" }: { w: string; tone?: "ink" | "muted" }) {
  return (
    <span
      className={
        tone === "ink"
          ? "block h-2 rounded-full bg-[var(--cms-ink)]/80"
          : "block h-1.5 rounded-full bg-[var(--cms-ink)]/20"
      }
      style={{ width: w }}
    />
  );
}

/** Small floating card: icon in a soft circle beside two bars. */
function CareChip({
  icon,
  tint,
  className,
  style,
  dot,
}: {
  icon: React.ReactNode;
  tint: string;
  className?: string;
  style?: CSSProperties;
  dot?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl bg-white/95 p-3 pr-5 shadow-[0_12px_32px_-12px_rgb(15_42_40/0.25)] ring-1 ring-black/5 backdrop-blur ${className ?? ""}`}
      style={style}
    >
      <span
        className="relative inline-flex size-10 items-center justify-center rounded-full"
        style={{ background: tint, color: "var(--cms-accent)" }}
      >
        {icon}
        {dot ? (
          <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-emerald-400 ring-2 ring-white" />
        ) : null}
      </span>
      <span className="flex flex-col gap-1.5">
        <Bar w="5.5rem" />
        <Bar w="3.5rem" tone="muted" />
      </span>
    </div>
  );
}

/** Floating care cards either side of the centred hero (wide screens only). */
export function HeroCareArt({ parallax }: { parallax?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden xl:block">
      <div className={parallax ? "cms-parallax-art absolute inset-0" : "absolute inset-0"}>
        <div className="db-hero-in-d2 absolute left-[max(2rem,calc(50%-38rem))] top-20 w-[11.5rem]">
          <HeroBookingCard className="db-ill-float h-auto w-full -rotate-3 drop-shadow-sm" />
        </div>
        <CareChip
          icon={<Stethoscope className="size-5" />}
          tint="var(--cms-accent-soft)"
          dot
          className="cms-bob db-hero-in-d2 absolute bottom-24 left-[max(3rem,calc(50%-35rem))]"
          style={{ ["--r" as string]: "2deg" }}
        />
        <div className="db-hero-in-d2 absolute right-[max(1.5rem,calc(50%-38rem))] top-28 w-[12.5rem]">
          <HeroHeartPulse className="db-ill-float-slow h-auto w-full" />
        </div>
        <CareChip
          icon={<BadgeCheck className="size-5" />}
          tint="#E3EDFB"
          className="cms-bob-slow db-hero-in-d2 absolute bottom-16 right-[max(3rem,calc(50%-34rem))]"
          style={{ ["--r" as string]: "-2deg" }}
        />
      </div>
    </div>
  );
}

/** Composition for the split hero when no photo is uploaded. */
export function HeroSplitArt() {
  return (
    <div aria-hidden className="relative mx-auto aspect-[4/3] w-full max-w-lg">
      <div className="absolute inset-[6%] rounded-full bg-[radial-gradient(closest-side,var(--cms-accent-soft),transparent)]" />
      <div className="absolute left-[8%] top-[10%] w-[46%]">
        <HeroBookingCard className="db-ill-float h-auto w-full -rotate-2 drop-shadow-md" />
      </div>
      <div className="absolute right-[4%] top-[4%] w-[44%]">
        <HeroHeartPulse className="db-ill-float-slow h-auto w-full" />
      </div>
      <CareChip
        icon={<CalendarCheck2 className="size-5" />}
        tint="var(--cms-accent-soft)"
        dot
        className="cms-bob absolute bottom-[8%] right-[10%]"
      />
      <CareChip
        icon={<HeartPulse className="size-5" />}
        tint="#FDE5DF"
        className="cms-bob-slow absolute bottom-[22%] left-[2%]"
      />
    </div>
  );
}
