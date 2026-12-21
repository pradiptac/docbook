import type { ReactNode } from "react";
import {
  Building,
  Building2,
  File,
  FileImage,
  FileText,
  Hospital,
  Microscope,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { toMin, type ScheduleSlot } from "@/lib/schedule";
import { humanizeEnum } from "@/lib/status";
import { cn } from "@/lib/utils";

/** Facility type → hue and icon, shared by the clinics list and detail pages. */
export const FACILITY_LOOK: Record<string, { hue: Hue; icon: LucideIcon }> = {
  CLINIC: { hue: "lavender", icon: Stethoscope },
  HOSPITAL: { hue: "sky", icon: Hospital },
  DIAGNOSTIC_CENTRE: { hue: "peach", icon: Microscope },
  POLYCLINIC: { hue: "teal", icon: Building2 },
  OTHER: { hue: "mint", icon: Building },
};

export function FacilityChip({ type }: { type: string }) {
  const look = FACILITY_LOOK[type] ?? FACILITY_LOOK.OTHER!;
  const Icon = look.icon;
  return (
    <Badge tone={look.hue} className="h-6 gap-1 px-2">
      <Icon className="size-3.5" aria-hidden />
      {humanizeEnum(type)}
    </Badge>
  );
}

/** Verification status → pill hue on the clinics list. */
export const STATUS_PILL_HUE: Record<string, Hue> = {
  DRAFT: "lavender",
  PENDING: "amber",
  UNDER_REVIEW: "amber",
  APPROVED: "mint",
  REJECTED: "rose",
  SUSPENDED: "rose",
};

/** Module-level so components stay pure under the react-hooks/purity rule. */
export function currentTime(): number {
  return Date.now();
}

/** Icon tile on the left, label and value on the right. */
export function InfoTile({
  icon: Icon,
  hue,
  label,
  children,
  className,
}: {
  icon: LucideIcon;
  hue: Hue;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-start gap-3", className)}>
      <span
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-lg",
          HUE_TILE[hue],
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="break-words text-sm">{children}</div>
      </div>
    </div>
  );
}

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Monday first. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** "Mon–Fri 09:00–13:00, 17:00–20:00 · Sat 09:00–13:00" from weekly slots. */
export function hoursSummary(slots: readonly ScheduleSlot[]): string | null {
  if (slots.length === 0) return null;
  const perDay = new Map<number, string>();
  for (const d of WEEK) {
    const ranges = slots
      .filter((s) => s.day === d)
      .sort((a, b) => toMin(a.start) - toMin(b.start))
      .map((s) => `${s.start}–${s.end}`);
    if (ranges.length) perDay.set(d, ranges.join(", "));
  }
  const groups: Array<{ days: number[]; ranges: string }> = [];
  for (const d of WEEK) {
    const ranges = perDay.get(d);
    if (!ranges) continue;
    const g = groups.find((x) => x.ranges === ranges);
    if (g) g.days.push(d);
    else groups.push({ days: [d], ranges });
  }
  const dayLabel = (days: number[]) => {
    const idx = days.map((d) => WEEK.indexOf(d));
    const runs: string[] = [];
    let start = 0;
    for (let i = 1; i <= idx.length; i++) {
      if (i === idx.length || idx[i] !== idx[i - 1]! + 1) {
        const a = DAY_SHORT[days[start]!]!;
        const b = DAY_SHORT[days[i - 1]!]!;
        runs.push(i - 1 === start ? a : `${a}–${b}`);
        start = i;
      }
    }
    return runs.join(", ");
  };
  return groups.map((g) => `${dayLabel(g.days)} ${g.ranges}`).join(" · ");
}

/** Document file-type tile: PDF rose, image sky, anything else lavender. */
export function fileLook(contentType: string, fileName: string): { hue: Hue; icon: LucideIcon; label: string } {
  const ct = contentType.toLowerCase();
  if (ct === "application/pdf" || /\.pdf$/i.test(fileName)) {
    return { hue: "rose", icon: FileText, label: "PDF" };
  }
  if (ct.startsWith("image/")) {
    return { hue: "sky", icon: FileImage, label: ct.slice(6).toUpperCase() || "Image" };
  }
  return { hue: "lavender", icon: File, label: "File" };
}
