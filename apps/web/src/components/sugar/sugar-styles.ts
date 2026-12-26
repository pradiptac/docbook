import {
  CalendarClock,
  CheckCircle2,
  HeartPulse,
  Hourglass,
  MessageSquareText,
  PauseCircle,
  PhoneOff,
  Pill,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Lightbulb,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  SgLevel,
  SugarCallOutcome,
  SugarState,
} from "@docbook/business-logic";

/** Plan Q2: calm colours for each reading level. */
export const SG_LEVEL_DOT: Record<SgLevel, string> = {
  in: "bg-hue-mint",
  high: "bg-hue-amber",
  low: "bg-hue-sky",
  check: "bg-hue-rose",
};
export const SG_LEVEL_TONE: Record<SgLevel, string> = {
  in: "bg-hue-mint-soft text-hue-mint",
  high: "bg-hue-amber-soft text-hue-amber",
  low: "bg-hue-sky-soft text-hue-sky",
  check: "bg-hue-rose-soft text-hue-rose",
};
export const SG_LEVEL_LABEL: Record<SgLevel, string> = {
  in: "In range",
  high: "A bit high",
  low: "Low",
  check: "Please check",
};

export const SUGAR_STATE_STYLE: Record<
  SugarState,
  { icon: LucideIcon; tone: string }
> = {
  low: { icon: TrendingDown, tone: "bg-hue-sky-soft text-hue-sky" },
  very_high: { icon: HeartPulse, tone: "bg-hue-rose-soft text-hue-rose" },
  out_of_range: { icon: TrendingUp, tone: "bg-hue-amber-soft text-hue-amber" },
  quiet: { icon: Hourglass, tone: "bg-hue-lavender-soft text-hue-lavender" },
  steady: { icon: CheckCircle2, tone: "bg-hue-mint-soft text-hue-mint" },
  new: { icon: Sparkles, tone: "bg-hue-teal-soft text-hue-teal" },
  ended: { icon: PauseCircle, tone: "bg-muted text-muted-foreground" },
};

export const SUGAR_OUTCOME_STYLE: Record<
  SugarCallOutcome,
  { icon: LucideIcon; tone: string; bar: string }
> = {
  well: {
    icon: CheckCircle2,
    tone: "bg-hue-mint-soft text-hue-mint",
    bar: "bg-hue-mint",
  },
  advice: {
    icon: Lightbulb,
    tone: "bg-hue-teal-soft text-hue-teal",
    bar: "bg-hue-teal",
  },
  medicine: {
    icon: Pill,
    tone: "bg-hue-amber-soft text-hue-amber",
    bar: "bg-hue-amber",
  },
  visit: {
    icon: CalendarClock,
    tone: "bg-hue-lavender-soft text-hue-lavender",
    bar: "bg-hue-lavender",
  },
  no_answer: {
    icon: PhoneOff,
    tone: "bg-hue-rose-soft text-hue-rose",
    bar: "bg-hue-rose",
  },
  message: {
    icon: MessageSquareText,
    tone: "bg-hue-sky-soft text-hue-sky",
    bar: "bg-hue-sky",
  },
};
