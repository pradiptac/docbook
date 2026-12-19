import type { StatusTone } from "@/lib/status";

type Side = "doctor" | "clinic";

/** Plain-English status from the viewer's side (who sent / who must answer). */
export function associationStatusMeta(
  status: string,
  viewer: Side,
): { label: string; tone: StatusTone } {
  switch (status) {
    case "INVITED":
      return viewer === "doctor"
        ? { label: "Invite — needs your answer", tone: "warning" }
        : { label: "Invite sent — waiting for doctor", tone: "info" };
    case "REQUESTED":
      return viewer === "clinic"
        ? { label: "Request — needs your answer", tone: "warning" }
        : { label: "Request sent — waiting for clinic", tone: "info" };
    case "ACTIVE":
      return { label: "Linked", tone: "success" };
    case "REJECTED":
      return { label: "Declined", tone: "danger" };
    case "CANCELLED":
      return { label: "Withdrawn", tone: "neutral" };
    case "ENDED":
      return { label: "Ended", tone: "neutral" };
    case "SUSPENDED":
      return { label: "Suspended", tone: "danger" };
    case "EXPIRED":
      return { label: "Expired", tone: "neutral" };
    default:
      return { label: status, tone: "neutral" };
  }
}

const TYPE_LABELS: Record<string, string> = {
  VISITING: "Visiting",
  PERMANENT: "Permanent",
  CONSULTANT: "Consultant",
  OTHER: "Other",
};

export function associationTypeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type;
}

export const ASSOCIATION_TYPES = ["VISITING", "PERMANENT", "CONSULTANT", "OTHER"] as const;
