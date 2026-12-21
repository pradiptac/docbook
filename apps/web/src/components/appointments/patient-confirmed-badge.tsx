import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format-ist";

/** Mint "Patient confirmed" tag: the patient tapped "I'll be there" on the reminder. */
export function PatientConfirmedBadge({
  confirmedAt,
  status,
  className,
}: {
  confirmedAt: string | Date | null | undefined;
  /** Only shown while the visit is still upcoming (CONFIRMED). */
  status?: string;
  className?: string;
}) {
  if (!confirmedAt) return null;
  if (status && status !== "CONFIRMED") return null;
  const at = new Date(confirmedAt);
  const title = Number.isNaN(at.getTime())
    ? "Confirmed by the patient"
    : `Confirmed by the patient on ${formatDateTime(at)}`;
  return (
    <Badge tone="mint" dot className={className} title={title}>
      Patient confirmed
    </Badge>
  );
}
