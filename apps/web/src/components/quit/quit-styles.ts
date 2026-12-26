import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Flame,
  MessageSquareText,
  PhoneOff,
  RotateCcw,
  Timer,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DoctorQuitCare } from "@docbook/business-logic";

type State = DoctorQuitCare["needCall"][number]["state"];
type Outcome = DoctorQuitCare["outcomes"][number]["key"];

/** Plan N2: colours and icons for where a quitter stands and how a call went. */
export const STATE_STYLE: Record<State, { icon: LucideIcon; tone: string }> = {
  using: { icon: Ban, tone: "bg-hue-rose-soft text-hue-rose" },
  slipping: { icon: RotateCcw, tone: "bg-hue-amber-soft text-hue-amber" },
  quiet: { icon: Timer, tone: "bg-hue-sky-soft text-hue-sky" },
  onTrack: { icon: CheckCircle2, tone: "bg-hue-mint-soft text-hue-mint" },
  notStarted: {
    icon: CalendarClock,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  ended: { icon: Ban, tone: "bg-muted text-muted-foreground" },
};

export const QUIT_OUTCOME_STYLE: Record<
  Outcome,
  { icon: LucideIcon; tone: string; bar: string }
> = {
  well: {
    icon: CheckCircle2,
    tone: "bg-hue-mint-soft text-hue-mint",
    bar: "bg-hue-mint",
  },
  hard: {
    icon: Flame,
    tone: "bg-hue-amber-soft text-hue-amber",
    bar: "bg-hue-amber",
  },
  using: {
    icon: RotateCcw,
    tone: "bg-hue-peach-soft text-hue-peach",
    bar: "bg-hue-peach",
  },
  no_answer: {
    icon: PhoneOff,
    tone: "bg-hue-rose-soft text-hue-rose",
    bar: "bg-hue-rose",
  },
  message: {
    icon: MessageSquareText,
    tone: "bg-hue-lavender-soft text-hue-lavender",
    bar: "bg-hue-lavender",
  },
};
