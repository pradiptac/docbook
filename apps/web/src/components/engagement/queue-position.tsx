"use client";

import { useEffect, useState } from "react";
import { Clock, Coffee, DoorOpen, Hash, Timer, UserRound } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import { HUE_TILE, type Hue } from "@/lib/hues";

/** Plan G1: the live place in the doctor's queue (see live-queue.ts). */
type Q = {
  ahead: number;
  etaMin: number;
  runningLateMin: number | null;
  state: "with_doctor" | "waiting" | "not_arrived" | "late_not_arrived";
  position: number | null;
  expectedAt: string;
  tokenNumber: number | null;
  nowServing: number[];
  waitingCount: number;
  consultMinutes: number;
  doctorName: string;
  onBreak: { until: string | null } | null;
} | null;

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const POLL_MS = 30_000;

/**
 * Live "2 ahead of you, about 25 min" for today's visit. `pill` sits in lists;
 * `card` (check-in and visit pages) adds the token being seen and the details.
 */
export function QueuePosition({ appointmentId, variant = "pill" }: { appointmentId: string; variant?: "pill" | "card" }) {
  const t = useT();
  const [q, setQ] = useState<Q>(null);

  useEffect(() => {
    let alive = true;
    async function tick() {
      if (document.visibilityState === "hidden") return;
      const res = await fetch(`/api/v1/me/visits/${appointmentId}?queue=1`, { cache: "no-store" }).catch(() => null);
      if (res?.ok && alive) setQ(((await res.json()) as { queue: Q }).queue);
    }
    const first = setTimeout(() => void tick(), 0);
    const id = setInterval(() => void tick(), POLL_MS);
    const onShow = () => void tick();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [appointmentId]);

  if (!q) return null;

  const headline =
    q.state === "with_doctor"
      ? t("engage.qWithDoctor")
      : q.state === "late_not_arrived"
        ? t("engage.qMissed")
        : q.ahead > 0
          ? t("engage.qAhead", { count: q.ahead })
          : q.etaMin <= 20
            ? t("engage.qNext")
            : null;
  const eta = q.state !== "with_doctor" && q.etaMin > 0 ? `${t("engage.qEta", { min: q.etaMin })} (${t("engage.qAround", { time: clock(q.expectedAt) })})` : null;
  const notes = [
    q.onBreak ? (q.onBreak.until ? t("engage.qBreak", { time: clock(q.onBreak.until) }) : t("engage.qBreakOpen")) : null,
    q.runningLateMin ? t("engage.qLate", { min: q.runningLateMin }) : null,
  ].filter(Boolean) as string[];

  if (variant === "pill") {
    return (
      <p
        aria-live="polite"
        className={cn(
          "db-pop-in inline-flex w-fit flex-wrap items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-medium",
          q.state === "with_doctor" ? "bg-hue-mint-soft text-hue-mint" : q.state === "late_not_arrived" ? "bg-hue-amber-soft text-hue-amber" : "bg-brand-soft text-brand",
        )}
      >
        <Timer className="size-3.5" aria-hidden />
        {headline ? <span>{headline}</span> : null}
        {eta && q.state !== "late_not_arrived" ? <span>{headline ? "· " : ""}{eta}</span> : null}
        {notes.map((n) => (
          <span key={n}>· {n}</span>
        ))}
      </p>
    );
  }

  const tiles: { icon: typeof Hash; hue: Hue; label: string; value: string }[] = [
    q.tokenNumber != null ? { icon: Hash, hue: "lavender", label: "Your token", value: `#${q.tokenNumber}` } : null,
    q.nowServing.length ? { icon: DoorOpen, hue: "mint", label: "With the doctor", value: q.nowServing.map((n) => `#${n}`).join(", ") } : null,
    q.state !== "with_doctor" && q.position != null ? { icon: UserRound, hue: "sky", label: "Your place", value: `${q.position} of ${q.waitingCount}` } : null,
    { icon: Clock, hue: "peach", label: "Usual visit", value: `${q.consultMinutes} min` },
  ].filter(Boolean) as { icon: typeof Hash; hue: Hue; label: string; value: string }[];

  return (
    <section aria-live="polite" className="uv-panel db-pop-in flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            q.state === "with_doctor" ? "bg-hue-mint-soft text-hue-mint" : q.state === "late_not_arrived" ? "bg-hue-amber-soft text-hue-amber" : "bg-hue-teal-soft text-hue-teal",
          )}
        >
          <Timer className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Live queue · {q.doctorName}</p>
          <p className="text-lg font-semibold leading-snug text-foreground">{headline ?? eta ?? t("engage.qWithDoctor")}</p>
          {headline && eta && q.state !== "late_not_arrived" ? <p className="text-sm text-foreground/80">{eta}</p> : null}
          {q.state === "not_arrived" ? <p className="mt-0.5 text-xs text-muted-foreground">{t("engage.qCheckIn")}</p> : null}
        </div>
      </div>
      {notes.length ? (
        <p className="flex flex-wrap items-center gap-1.5 rounded-lg bg-hue-amber-soft px-3 py-1.5 text-xs text-hue-amber">
          {q.onBreak ? <Coffee className="size-3.5" aria-hidden /> : <Clock className="size-3.5" aria-hidden />}
          {notes.join(" · ")}
        </p>
      ) : null}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((tile) => (
          <li key={tile.label} className="flex items-center gap-2 rounded-xl border border-border bg-background px-2.5 py-2">
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", HUE_TILE[tile.hue])}>
              <tile.icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] text-muted-foreground">{tile.label}</span>
              <span className="block text-sm font-semibold leading-tight tabular-nums break-words">{tile.value}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-muted-foreground">Updates on its own. We&apos;ll notify you when you&apos;re nearly up.</p>
    </section>
  );
}
