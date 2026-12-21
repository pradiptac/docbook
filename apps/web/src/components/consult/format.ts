import { formatDate, formatDateTime } from "@/lib/format-ist";
/** Shared display helpers for consult screens (IST, whole rupees). */
export const inr = (paise: number) => (paise > 0 ? `₹${Math.round(paise / 100).toLocaleString("en-IN")}` : "Free");

export const istTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export const istDate = (iso: string) => formatDate(iso);

export const istDateTime = (iso: string) => formatDateTime(iso);
