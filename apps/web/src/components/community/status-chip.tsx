import { cn } from "@/lib/utils";

const TONE: Record<string, string> = {
  PENDING: "bg-warning-soft text-warning",
  SUBMITTED: "bg-warning-soft text-warning",
  APPROVED: "bg-info-soft text-info",
  CHANGES_REQUESTED: "bg-warning-soft text-warning",
  ANSWERED: "bg-success-soft text-success",
  PUBLISHED: "bg-success-soft text-success",
  REJECTED: "bg-muted text-muted-foreground",
  ARCHIVED: "bg-muted text-muted-foreground",
  DRAFT: "bg-muted text-foreground",
  HIDDEN: "bg-muted text-muted-foreground",
  QUEUED: "bg-warning-soft text-warning",
  SENDING: "bg-info-soft text-info",
  SENT: "bg-success-soft text-success",
  SKIPPED: "bg-muted text-muted-foreground",
  CANCELLED: "bg-muted text-muted-foreground",
};

/** Small status pill for questions, articles and newsletter sends. */
export function StatusChip({ status, label, className }: { status: string; label: string; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", TONE[status] ?? "bg-muted text-foreground", className)}>
      {label}
    </span>
  );
}
