"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  CalendarClock,
  ClipboardCheck,
  FileText,
  FlaskConical,
  HeartPulse,
  History,
  MessageCircleHeart,
  Pill,
  ShieldAlert,
  Smile,
  Sparkles,
  UserPlus,
  Waypoints,
  Baby,
  NotebookPen,
  MessageCircleQuestion,
  Gauge,
  Bandage,
  Tent,
  Dumbbell,
  HandHeart,
  Footprints,
} from "lucide-react";
import type { BriefKey, BriefPoint, VisitBrief } from "@docbook/business-logic";

const ICON: Record<BriefKey, typeof Pill> = {
  first: UserPlus,
  history: History,
  referral: Waypoints,
  complaint: MessageCircleHeart,
  allergy: ShieldAlert,
  pregnancy: Baby,
  feeling: Smile,
  followup: CalendarClock,
  adherence: Pill,
  program: Activity,
  lab: FlaskConical,
  records: FileText,
  vitals: HeartPulse,
  diary: NotebookPen,
  checks: Gauge,
  procedure: Bandage,
  camp: Tent,
  homeplan: Dumbbell,
  checkin: HandHeart,
  activity: Footprints,
  falls: Footprints,
  questions: MessageCircleQuestion,
};

const TONE: Record<BriefPoint["tone"], string> = {
  warn: "bg-hue-rose-soft text-hue-rose",
  info: "bg-hue-sky-soft text-hue-sky",
  good: "bg-hue-mint-soft text-hue-mint",
};

/** The brief's points: icon beside each line, warnings tinted. */
export function BriefPoints({
  points,
  compact = false,
}: {
  points: BriefPoint[];
  compact?: boolean;
}) {
  return (
    <ul className={`grid gap-x-4 gap-y-1.5 ${compact ? "" : "md:grid-cols-2"}`}>
      {points.map((p, i) => {
        const Icon = ICON[p.key];
        return (
          <li key={`${p.key}-${i}`} className="flex items-start gap-2 text-sm">
            <span
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-md ${TONE[p.tone]}`}
            >
              <Icon className="size-3.5" aria-hidden />
            </span>
            {p.href ? (
              <a
                href={p.href}
                className={`underline decoration-dotted underline-offset-2 hover:text-hue-teal ${p.tone === "warn" ? "font-medium" : ""}`}
              >
                {p.text}
              </a>
            ) : (
              <span className={p.tone === "warn" ? "font-medium" : ""}>
                {p.text}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** "Before you start" card at the top of the consult. */
export function VisitBriefPanel({ appointmentId }: { appointmentId: string }) {
  const [brief, setBrief] = useState<VisitBrief | null>(null);
  useEffect(() => {
    let live = true;
    void fetch(
      `/api/v1/doctors/me/visit-brief?appointmentId=${encodeURIComponent(appointmentId)}`,
      { cache: "no-store" },
    ).then(async (r) => {
      if (live && r.ok) setBrief(await r.json());
    });
    return () => {
      live = false;
    };
  }, [appointmentId]);
  if (!brief || !brief.points.length) return null;
  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 print:hidden"
      aria-label="Before you start"
    >
      <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span className="grid size-7 place-items-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
          <ClipboardCheck className="size-4" aria-hidden />
        </span>
        Before you start
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          <Sparkles className="size-3" aria-hidden />
          {brief.headline}
        </span>
      </h2>
      <BriefPoints points={brief.points} />
    </section>
  );
}
