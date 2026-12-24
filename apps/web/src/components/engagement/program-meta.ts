import { Activity, Baby, Droplet, HeartPulse, Scale } from "lucide-react";
import type { ProgramDto, ProgramKind } from "@docbook/business-logic";

export const PROGRAM_LOOK: Record<
  ProgramKind,
  { icon: typeof Activity; tile: string; stroke: string }
> = {
  diabetes: {
    icon: Droplet,
    tile: "bg-hue-sky-soft text-hue-sky",
    stroke: "stroke-hue-sky",
  },
  hypertension: {
    icon: HeartPulse,
    tile: "bg-hue-rose-soft text-hue-rose",
    stroke: "stroke-hue-rose",
  },
  weight: {
    icon: Scale,
    tile: "bg-hue-mint-soft text-hue-mint",
    stroke: "stroke-hue-mint",
  },
  thyroid: {
    icon: Activity,
    tile: "bg-hue-lavender-soft text-hue-lavender",
    stroke: "stroke-hue-lavender",
  },
  pregnancy: {
    icon: Baby,
    tile: "bg-hue-peach-soft text-hue-peach",
    stroke: "stroke-hue-peach",
  },
};

export const STATUS_LOOK: Record<
  ProgramDto["status"],
  { label: string; chip: string }
> = {
  on_track: { label: "On track", chip: "bg-hue-mint-soft text-hue-mint" },
  off_target: { label: "Off target", chip: "bg-hue-rose-soft text-hue-rose" },
  not_logging: {
    label: "Not logging",
    chip: "bg-hue-amber-soft text-hue-amber",
  },
  new: { label: "Just started", chip: "bg-hue-sky-soft text-hue-sky" },
};

/** Dashed target lines for a metric's trend. */
export function targetLines(
  metric: string,
  t: ProgramDto["targets"],
): number[] {
  if (metric === "bp") return t.sysMax != null ? [t.sysMax] : [];
  if (metric === "sugar_fasting")
    return t.fastingMax != null ? [t.fastingMax] : [];
  if (metric === "sugar_after_meal")
    return t.afterMealMax != null ? [t.afterMealMax] : [];
  if (metric === "weight") return t.targetKg != null ? [t.targetKg] : [];
  if (metric === "tsh")
    return [t.tshMin, t.tshMax].filter((v): v is number => v != null);
  return [];
}
