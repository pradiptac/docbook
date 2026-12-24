import type { ReferralStatus, ReferralUrgency } from "@docbook/business-logic";

export const REF_STATUS: Record<
  ReferralStatus,
  { label: string; chip: string }
> = {
  sent: {
    label: "Waiting for reply",
    chip: "bg-hue-amber-soft text-hue-amber",
  },
  accepted: { label: "Accepted", chip: "bg-hue-sky-soft text-hue-sky" },
  declined: { label: "Declined", chip: "bg-hue-rose-soft text-hue-rose" },
  booked: { label: "Booked", chip: "bg-hue-lavender-soft text-hue-lavender" },
  seen: { label: "Seen", chip: "bg-hue-mint-soft text-hue-mint" },
  cancelled: { label: "Withdrawn", chip: "bg-muted text-muted-foreground" },
};

export const URGENCY: Record<ReferralUrgency, { label: string; chip: string }> =
  {
    routine: { label: "Routine", chip: "bg-muted text-muted-foreground" },
    soon: { label: "Within a week", chip: "bg-hue-amber-soft text-hue-amber" },
    urgent: { label: "Urgent", chip: "bg-hue-rose-soft text-hue-rose" },
  };
