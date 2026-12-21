import type { MessageKey } from "@docbook/i18n";
import { rupees } from "@/components/offers/money";
import { formatDate } from "@/lib/format-ist";

type T = (key: MessageKey, params?: Record<string, string | number>) => string;

export const SAMPLE_KEYS: Record<string, MessageKey> = {
  blood: "labs.sampleBlood",
  urine: "labs.sampleUrine",
  stool: "labs.sampleStool",
  swab: "labs.sampleSwab",
  saliva: "labs.sampleSaliva",
  imaging: "labs.sampleImaging",
  other: "labs.sampleOther",
};

export const LAB_STATUS_KEYS: Record<string, MessageKey> = {
  PENDING_PAYMENT: "labs.stPending",
  BOOKED: "labs.stBooked",
  SAMPLE_COLLECTED: "labs.stCollected",
  PROCESSING: "labs.stProcessing",
  REPORT_READY: "labs.stReport",
  COMPLETED: "labs.stCompleted",
  CANCELLED: "labs.stCancelled",
};

export const LAB_STATUS_TONE: Record<string, string> = {
  PENDING_PAYMENT: "bg-warning-soft text-foreground",
  BOOKED: "bg-info-soft text-foreground",
  SAMPLE_COLLECTED: "bg-info-soft text-foreground",
  PROCESSING: "bg-info-soft text-foreground",
  REPORT_READY: "bg-success-soft text-foreground",
  COMPLETED: "bg-success-soft text-foreground",
  CANCELLED: "bg-muted text-muted-foreground",
};

export function turnaround(t: T, hours: number) {
  return hours >= 48 && hours % 24 === 0 ? t("labs.reportInDays", { n: hours / 24 }) : t("labs.reportInHours", { n: hours });
}

export function LabStatusPill({ status, t }: { status: string; t: T }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ${LAB_STATUS_TONE[status] ?? "bg-muted"}`}>
      {t(LAB_STATUS_KEYS[status] ?? "labs.stBooked")}
    </span>
  );
}

export { rupees };

/** IST date and time for slots. */
export function slotLabel(iso: string, locale: string, withDate = true) {
  const d = new Date(iso);
  const loc = locale === "en" ? "en-IN" : `${locale}-IN`;
  const time = d.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  if (!withDate) return time;
  const day = `${d.toLocaleDateString(loc, { weekday: "short", timeZone: "Asia/Kolkata" })}, ${formatDate(d)}`;
  return `${day}, ${time}`;
}
