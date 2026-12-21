import { Badge } from "@/components/ui/badge";

const META: Record<string, { label: string; tone: "sky" | "lavender" | "mint" | "amber" }> = {
  DRAFT: { label: "Draft", tone: "sky" },
  APPROVED: { label: "Approved", tone: "lavender" },
  PAID: { label: "Paid", tone: "mint" },
  ON_HOLD: { label: "On hold", tone: "amber" },
};

export function SettlementStatusBadge({ status }: { status: string }) {
  const m = META[status] ?? { label: status, tone: "sky" as const };
  return (
    <Badge tone={m.tone} dot>
      {m.label}
    </Badge>
  );
}

export const paiseToInr = (paise: number) =>
  `${paise < 0 ? "−" : ""}₹${(Math.abs(paise) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const periodLabel = (startIso: string, endIso: string) => {
  const f = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  // periodEnd is exclusive: show the last day included.
  const last = new Date(new Date(endIso).getTime() - 1);
  return `${f(new Date(startIso))} – ${f(last)}`;
};
