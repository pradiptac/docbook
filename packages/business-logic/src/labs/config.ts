import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "../settings/service";
import { istWallToUtc, parseIsoDate, istDateDayOfWeek } from "../appointments/time";
import { priceWithOffers, type CouponTerms, type OfferPrice } from "../offers/config";

/** Built-in values used until an admin saves Settings → Lab tests and reach. */
export const LABS_DEFAULTS = {
  /** Patients can browse and order lab tests. */
  labsEnabled: true,
  /** How many days ahead a collection or lab visit can be booked. */
  bookingDays: 7,
  /** Sponsored listings are served and sold. */
  reachEnabled: true,
  /** Most sponsored cards at the top of one results page. */
  reachSlots: 2,
  /** Wellness reminders (water, movement, checkup) are offered to patients. */
  wellnessEnabled: true,
} as const;

/** An unpaid order is released after this long (its slot goes back). */
export const LAB_PENDING_PAYMENT_TTL_MS = 30 * 60_000;

export type LabsConfig = {
  labsEnabled: boolean;
  bookingDays: number;
  reachEnabled: boolean;
  reachSlots: number;
  wellnessEnabled: boolean;
};

function intSetting(raw: string | null, fallback: number, min: number, max: number): number {
  if (raw == null || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

function boolSetting(raw: string | null, fallback: boolean): boolean {
  if (raw == null || raw.trim() === "") return fallback;
  return raw === "true";
}

export async function getLabsConfig(db: PrismaClient): Promise<LabsConfig> {
  const [labs, days, reach, slots, wellness] = await Promise.all([
    getSystemSetting(db, "labs.enabled"),
    getSystemSetting(db, "labs.booking_days"),
    getSystemSetting(db, "reach.enabled"),
    getSystemSetting(db, "reach.slots_per_page"),
    getSystemSetting(db, "wellness.enabled"),
  ]);
  const d = LABS_DEFAULTS;
  return {
    labsEnabled: boolSetting(labs.value, d.labsEnabled),
    bookingDays: intSetting(days.value, d.bookingDays, 1, 30),
    reachEnabled: boolSetting(reach.value, d.reachEnabled),
    reachSlots: intSetting(slots.value, d.reachSlots, 1, 4),
    wellnessEnabled: boolSetting(wellness.value, d.wellnessEnabled),
  };
}

/* ---------------- Price ---------------- */

/**
 * Lab order price: tests are the list price (coupons apply to them), the
 * home collection fee is added on top and never discounted. Same GST and ₹1
 * floor as every other checkout.
 */
export function labOrderPrice(input: {
  itemPaise: number[];
  collectionFeePaise: number;
  coupon?: CouponTerms | null;
  creditBalancePaise?: number;
}): OfferPrice {
  const listPaise = input.itemPaise.reduce((s, p) => s + Math.max(0, Math.floor(p)), 0);
  return priceWithOffers({
    listPaise,
    extraPaise: Math.max(0, input.collectionFeePaise),
    coupon: input.coupon ?? null,
    creditBalancePaise: input.creditBalancePaise ?? 0,
  });
}

/* ---------------- Home collection area ---------------- */

/** Pincodes as the lab typed them: 6 digits, unique, sorted. */
export function cleanPincodes(list: string[]): string[] {
  return [...new Set(list.map((p) => p.trim()).filter((p) => /^[1-9]\d{5}$/.test(p)))].sort();
}

/** Does the lab collect at this pincode? */
export function pincodeServed(lab: { labCollectionPincodes: string[] }, pincode: string | null | undefined): boolean {
  const pin = pincode?.trim() ?? "";
  if (!/^[1-9]\d{5}$/.test(pin)) return false;
  return lab.labCollectionPincodes.includes(pin);
}

/* ---------------- Status rules ---------------- */

export type LabStatus =
  | "PENDING_PAYMENT"
  | "BOOKED"
  | "SAMPLE_COLLECTED"
  | "PROCESSING"
  | "REPORT_READY"
  | "COMPLETED"
  | "CANCELLED";

/** Moves lab staff can make with a status update (the report upload moves to REPORT_READY). */
const NEXT: Record<LabStatus, LabStatus[]> = {
  PENDING_PAYMENT: [],
  BOOKED: ["SAMPLE_COLLECTED"],
  SAMPLE_COLLECTED: ["PROCESSING"],
  PROCESSING: [],
  REPORT_READY: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function labTransitionAllowed(from: LabStatus, to: LabStatus): boolean {
  return NEXT[from]?.includes(to) ?? false;
}

/** A report can be uploaded once the sample is in (or to replace one before completion). */
export function labReportUploadAllowed(status: LabStatus): boolean {
  return status === "SAMPLE_COLLECTED" || status === "PROCESSING" || status === "REPORT_READY";
}

/** The lab may cancel (full refund) until the report is out. */
export function labCanCancel(status: LabStatus): boolean {
  return status === "PENDING_PAYMENT" || status === "BOOKED" || status === "SAMPLE_COLLECTED" || status === "PROCESSING";
}

/* ---------------- Slots ---------------- */

export type LabWindowRow = {
  id: string;
  mode: "HOME" | "LAB_VISIT";
  weekday: number;
  startMin: number;
  endMin: number;
  capacity: number;
  isActive: boolean;
};

export type LabSlot = {
  windowId: string;
  start: string;
  end: string;
  left: number;
};

/**
 * Bookable windows on an IST day: active windows for that weekday and mode,
 * minus full ones and those inside the notice period.
 */
export function labSlotsForDay(input: {
  windows: LabWindowRow[];
  mode: "HOME" | "LAB_VISIT";
  date: string;
  /** Live bookings per window id on that day. */
  booked: Map<string, number>;
  noticeHours: number;
  now: Date;
}): LabSlot[] {
  const { year, month, day } = parseIsoDate(input.date);
  const weekday = istDateDayOfWeek(year, month, day);
  const earliest = input.now.getTime() + input.noticeHours * 3_600_000;
  return input.windows
    .filter((w) => w.isActive && w.mode === input.mode && w.weekday === weekday)
    .sort((a, b) => a.startMin - b.startMin)
    .map((w) => {
      const start = istWallToUtc(year, month, day, w.startMin);
      const end = istWallToUtc(year, month, day, Math.min(w.endMin, 1440));
      return { windowId: w.id, start, end, left: w.capacity - (input.booked.get(w.id) ?? 0) };
    })
    .filter((s) => s.left > 0 && s.start.getTime() >= earliest)
    .map((s) => ({ windowId: s.windowId, start: s.start.toISOString(), end: s.end.toISOString(), left: s.left }));
}

/** URL-safe slug from a test name plus the lab's slug. */
export function labTestSlug(name: string, clinicSlug: string): string {
  const base = `${name}-${clinicSlug}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.slice(0, 110) || "lab-test";
}
