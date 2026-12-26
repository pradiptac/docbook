import {
  BedDouble,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CloudRain,
  HeartHandshake,
  MessageSquareText,
  PhoneOff,
  Timer,
  TrendingUp,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DoctorMindCare } from "@docbook/business-logic";

type State = DoctorMindCare["needCall"][number]["state"];
type Outcome = DoctorMindCare["outcomes"][number]["key"];

/** Plan P2: colours and icons for where a Calm mind patient stands. */
export const MIND_STATE_STYLE: Record<
  State,
  { icon: LucideIcon; tone: string }
> = {
  check_high: {
    icon: ClipboardCheck,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  rising: { icon: TrendingUp, tone: "bg-hue-peach-soft text-hue-peach" },
  low_run: { icon: CloudRain, tone: "bg-hue-sky-soft text-hue-sky" },
  poor_sleep: { icon: BedDouble, tone: "bg-hue-amber-soft text-hue-amber" },
  quiet: { icon: Timer, tone: "bg-muted text-muted-foreground" },
  steady: { icon: CheckCircle2, tone: "bg-hue-mint-soft text-hue-mint" },
};

/** Plan P2: colours and icons for how a call went. */
export const MIND_OUTCOME_STYLE: Record<
  Outcome,
  { icon: LucideIcon; tone: string; bar: string }
> = {
  well: {
    icon: CheckCircle2,
    tone: "bg-hue-mint-soft text-hue-mint",
    bar: "bg-hue-mint",
  },
  support: {
    icon: HeartHandshake,
    tone: "bg-hue-teal-soft text-hue-teal",
    bar: "bg-hue-teal",
  },
  visit: {
    icon: CalendarClock,
    tone: "bg-hue-lavender-soft text-hue-lavender",
    bar: "bg-hue-lavender",
  },
  referred: {
    icon: Users,
    tone: "bg-hue-sky-soft text-hue-sky",
    bar: "bg-hue-sky",
  },
  no_answer: {
    icon: PhoneOff,
    tone: "bg-hue-rose-soft text-hue-rose",
    bar: "bg-hue-rose",
  },
  message: {
    icon: MessageSquareText,
    tone: "bg-hue-amber-soft text-hue-amber",
    bar: "bg-hue-amber",
  },
};

/** Plan P2: mood dot colours, 1 very low to 5 great. */
export const MOOD_DOT: Record<number, string> = {
  1: "bg-hue-lavender",
  2: "bg-hue-sky",
  3: "bg-hue-amber",
  4: "bg-hue-teal",
  5: "bg-hue-mint",
};
export const MOOD_LABEL: Record<number, string> = {
  1: "Very low",
  2: "Low",
  3: "Okay",
  4: "Good",
  5: "Great",
};

/** "7 h 30 min" from minutes. */
export function hoursLabel(mins: number) {
  return `${Math.floor(mins / 60)} h ${mins % 60} min`;
}
