"use client";

import { useT } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";

/** The patient's view of a visit: attended, missed, or not marked yet once its time is over. */
export function VisitStatusBadge({ status, over }: { status: string; over: boolean }) {
  const t = useT();
  if (status === "COMPLETED") return <StatusBadge status={status} label={t("engage.visitAttended")} />;
  if (status === "NO_SHOW") return <StatusBadge status={status} label={t("engage.visitMissed")} />;
  if (over && ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(status))
    return (
      <Badge tone="warning" dot>
        {t("engage.visitNotMarked")}
      </Badge>
    );
  // Never confirmed or paid in time.
  if (over && ["PENDING_CONFIRMATION", "HELD"].includes(status)) return <StatusBadge status="EXPIRED" />;
  return <StatusBadge status={status} />;
}
