import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Dumbbell,
  Frown,
  Hourglass,
  Lightbulb,
  Meh,
  MessageSquareText,
  PauseCircle,
  PhoneOff,
  Smile,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  JointCallOutcome,
  JointState,
  JtBand,
} from "@docbook/business-logic";

/** Plan R2: calm colours for each pain band. */
export const JC_BAND: Record<
  JtBand,
  { tone: string; dot: string; icon: LucideIcon; label: string }
> = {
  mild: {
    tone: "bg-hue-mint-soft text-hue-mint",
    dot: "bg-hue-mint",
    icon: Smile,
    label: "Mild",
  },
  moderate: {
    tone: "bg-hue-amber-soft text-hue-amber",
    dot: "bg-hue-amber",
    icon: Meh,
    label: "Moderate",
  },
  severe: {
    tone: "bg-hue-rose-soft text-hue-rose",
    dot: "bg-hue-rose",
    icon: Frown,
    label: "Severe",
  },
};

export const JOINT_STATE_STYLE: Record<
  JointState,
  { icon: LucideIcon; tone: string }
> = {
  warning: { icon: AlertTriangle, tone: "bg-hue-rose-soft text-hue-rose" },
  rising: { icon: TrendingUp, tone: "bg-hue-amber-soft text-hue-amber" },
  no_exercise: { icon: Dumbbell, tone: "bg-hue-peach-soft text-hue-peach" },
  quiet: { icon: Hourglass, tone: "bg-hue-lavender-soft text-hue-lavender" },
  steady: { icon: CheckCircle2, tone: "bg-hue-mint-soft text-hue-mint" },
  new: { icon: Sparkles, tone: "bg-hue-teal-soft text-hue-teal" },
  ended: { icon: PauseCircle, tone: "bg-muted text-muted-foreground" },
};

export const JOINT_OUTCOME_STYLE: Record<
  JointCallOutcome,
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
  exercises: {
    icon: Dumbbell,
    tone: "bg-hue-peach-soft text-hue-peach",
    bar: "bg-hue-peach",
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
