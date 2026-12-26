import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Gauge,
  MessageSquareText,
  PhoneCall,
  PhoneOff,
  Timer,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DoctorBreatheCare } from "@docbook/business-logic";

type State = DoctorBreatheCare["needCall"][number]["state"];
type Outcome = DoctorBreatheCare["outcomes"][number]["key"];

/** Plan O2: colours and icons for where a breathing patient stands. */
export const BREATHE_STATE_STYLE: Record<
  State,
  { icon: LucideIcon; tone: string }
> = {
  red: { icon: PhoneCall, tone: "bg-hue-rose-soft text-hue-rose" },
  poor: { icon: Gauge, tone: "bg-hue-peach-soft text-hue-peach" },
  reliever: { icon: Wind, tone: "bg-hue-amber-soft text-hue-amber" },
  amber: { icon: AlertTriangle, tone: "bg-hue-amber-soft text-hue-amber" },
  quiet: { icon: Timer, tone: "bg-hue-sky-soft text-hue-sky" },
  steady: { icon: CheckCircle2, tone: "bg-hue-mint-soft text-hue-mint" },
  ended: { icon: Timer, tone: "bg-muted text-muted-foreground" },
};

/** Plan O2: colours and icons for how a call went. */
export const BREATHE_OUTCOME_STYLE: Record<
  Outcome,
  { icon: LucideIcon; tone: string; bar: string }
> = {
  well: {
    icon: CheckCircle2,
    tone: "bg-hue-mint-soft text-hue-mint",
    bar: "bg-hue-mint",
  },
  advice: {
    icon: ClipboardCheck,
    tone: "bg-hue-sky-soft text-hue-sky",
    bar: "bg-hue-sky",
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
    tone: "bg-hue-amber-soft text-hue-amber",
    bar: "bg-hue-amber",
  },
};
