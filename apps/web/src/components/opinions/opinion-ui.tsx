import {
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle,
  CreditCard,
} from "lucide-react";

export const rupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const STATUS: Record<
  string,
  { label: string; cls: string; Icon: typeof Clock }
> = {
  PENDING_PAYMENT: {
    label: "Awaiting payment",
    cls: "bg-hue-amber-soft text-hue-amber",
    Icon: CreditCard,
  },
  OPEN: {
    label: "Waiting for reply",
    cls: "bg-hue-sky-soft text-hue-sky",
    Icon: Clock,
  },
  ANSWERED: {
    label: "Answered",
    cls: "bg-hue-mint-soft text-hue-mint",
    Icon: CheckCircle2,
  },
  DECLINED: {
    label: "Declined · refunded",
    cls: "bg-hue-rose-soft text-hue-rose",
    Icon: XCircle,
  },
  EXPIRED: {
    label: "No reply · refunded",
    cls: "bg-hue-peach-soft text-hue-peach",
    Icon: RotateCcw,
  },
  CANCELLED: {
    label: "Withdrawn",
    cls: "bg-muted text-muted-foreground",
    Icon: XCircle,
  },
};

export const opinionStatusLabel = (status: string) => (STATUS[status] ?? STATUS.CANCELLED!).label;

export function OpinionStatus({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS.CANCELLED!;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}
    >
      <s.Icon className="size-3.5" aria-hidden />
      {s.label}
    </span>
  );
}
