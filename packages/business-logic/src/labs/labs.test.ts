import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { bustSettingCache } from "../settings/service";
import { createSandboxProvider } from "../payments/provider";
import { resetObjectStoreForTests } from "../storage/object-store";
import { makeTestDb, type Row, type Table } from "../offers/test-db";
import { labOrderPrice, labSlotsForDay, labTransitionAllowed, pincodeServed, cleanPincodes } from "./config";
import { cancelLabBookingByLab, cancelMyLabBooking, createLabBooking, updateLabBookingStatus, uploadLabReport } from "./bookings";
import { embedFrameAncestors, embedOriginAllowed, normalizeEmbedDomains } from "../embed/widget";
import { createMemoryReachStore, flushListingEvents, isBotUserAgent, recordListingEvents, resetReachCaches } from "../reach/events";
import { checkupDueDate, dueWellnessReminders } from "../wellness/reminders";

// Wed 30 Dec 2026, 09:00 IST.
const NOW = new Date("2026-12-30T03:30:00Z");
const CHROME = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

process.env.DOCBOOK_UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "docbook-labs-"));

/* ---------------- Fixtures ---------------- */

const LAB = {
  id: "clinic_lab",
  name: "Sunrise Diagnostics",
  slug: "sunrise-diagnostics",
  isLab: true,
  isSandbox: false,
  isDemo: false,
  labCollectionPincodes: ["411001", "411004"],
  labCollectionFeePaise: 9_900,
  labNoticeHours: 2,
  contactPhone: null,
  visitPolicyOn: false,
  patientCanCancel: true,
  patientCanReschedule: true,
  changeCutoffHours: 2,
  maxReschedules: 2,
  fullRefundHours: 24,
  lateRefundPercent: 50,
  paymentMode: "ONLINE",
};
const OTHER_LAB = { ...LAB, id: "clinic_other", name: "Hilltop Labs", slug: "hilltop-labs", labCollectionPincodes: ["560001"] };

const TESTS = [
  { id: "t_cbc", clinicId: LAB.id, name: "Complete blood count", kind: "TEST", pricePaise: 35_000, homeCollection: true, isActive: true, concernIds: [] },
  { id: "t_lipid", clinicId: LAB.id, name: "Lipid profile", kind: "TEST", pricePaise: 60_000, homeCollection: true, isActive: true, concernIds: [] },
  { id: "t_xray", clinicId: LAB.id, name: "Chest X-ray", kind: "TEST", pricePaise: 45_000, homeCollection: false, isActive: true, concernIds: [] },
  { id: "t_other", clinicId: OTHER_LAB.id, name: "Thyroid panel", kind: "TEST", pricePaise: 50_000, homeCollection: true, isActive: true, concernIds: [] },
];

// Wednesday (weekday 3) and Thursday (4) windows.
const WINDOWS = [
  { id: "w_home_wed", clinicId: LAB.id, mode: "HOME", weekday: 3, startMin: 7 * 60, endMin: 9 * 60, capacity: 2, isActive: true },
  { id: "w_home_wed_pm", clinicId: LAB.id, mode: "HOME", weekday: 3, startMin: 15 * 60, endMin: 17 * 60, capacity: 1, isActive: true },
  { id: "w_home_thu", clinicId: LAB.id, mode: "HOME", weekday: 4, startMin: 7 * 60, endMin: 9 * 60, capacity: 2, isActive: true },
  { id: "w_visit_thu", clinicId: LAB.id, mode: "LAB_VISIT", weekday: 4, startMin: 10 * 60, endMin: 12 * 60, capacity: 5, isActive: true },
];

function hydrate(name: string, row: Row, t: Record<string, Table>): Row {
  switch (name) {
    case "labTest":
      return { ...row, clinic: t.clinic!.rows.find((c) => c.id === row.clinicId) ?? null };
    case "clinic":
      return { ...row, branches: [{ id: `br_${row.id}`, name: "Main", addressLine1: "12 Lake Road", addressLine2: null, city: "Pune", state: "Maharashtra", pinCode: "411001", contactPhone: "+919800000000" }] };
    case "labBooking":
      return {
        ...row,
        items: t.labBookingItem!.rows.filter((i) => i.bookingId === row.id),
        history: t.labBookingStatusHistory!.rows.filter((h) => h.bookingId === row.id),
        payments: t.payment!.rows
          .filter((p) => p.labBookingId === row.id)
          .map((p) => ({ ...p, refunds: t.refund!.rows.filter((r) => r.paymentId === p.id) })),
        clinic: hydrate("clinic", t.clinic!.rows.find((c) => c.id === row.clinicId)!, t),
        patient: t.user!.rows.find((u) => u.id === row.patientUserId) ?? { id: row.patientUserId, name: "Patient", phone: null },
      };
    case "clinicMembership":
      return { ...row, clinic: t.clinic!.rows.find((c) => c.id === row.clinicId) };
    case "payment":
      return {
        ...row,
        refunds: t.refund!.rows.filter((r) => r.paymentId === row.id),
        appointment: null,
        instantConsult: null,
        labBooking: t.labBooking!.rows.find((b) => b.id === row.labBookingId) ?? null,
      };
    default:
      return row;
  }
}

function setup(seed: Record<string, Row[]> = {}) {
  return makeTestDb(
    {
      systemSetting: [],
      clinic: [{ ...LAB }, { ...OTHER_LAB }],
      labTest: TESTS.map((x) => ({ ...x })),
      labCollectionWindow: WINDOWS.map((w) => ({ ...w })),
      labBooking: [],
      labBookingItem: [],
      labBookingStatusHistory: [],
      payment: [],
      refund: [],
      coupon: [],
      couponRedemption: [],
      creditLedgerEntry: [],
      auditLog: [],
      inAppNotification: [],
      notificationPreference: [],
      userDevice: [],
      healthRecord: [],
      user: [{ id: "u_pat", name: "Asha Patient", phone: "+919811111111" }],
      clinicMembership: [
        { id: "m1", clinicId: LAB.id, userId: "u_lab", role: "OWNER", permissions: [], createdAt: new Date(0) },
        { id: "m2", clinicId: OTHER_LAB.id, userId: "u_other_lab", role: "STAFF", permissions: ["queue:manage"], createdAt: new Date(0) },
        { id: "m3", clinicId: LAB.id, userId: "u_lab_desk", role: "STAFF", permissions: [], createdAt: new Date(0) },
      ],
      ...seed,
    },
    { hydrate, unique: { labBooking: ["idempotencyKey"] } },
  );
}

const slotAt = (iso: string) => new Date(iso).toISOString();
// Thursday 31 Dec 07:00 IST.
const THU_7AM = slotAt("2026-12-31T01:30:00Z");

beforeEach(() => {
  bustSettingCache();
  resetObjectStoreForTests();
  resetReachCaches();
});

/* ---------------- Price ---------------- */

describe("lab order price", () => {
  it("adds the collection fee once and never discounts it", () => {
    const p = labOrderPrice({ itemPaise: [35_000, 60_000], collectionFeePaise: 9_900, coupon: { kind: "PERCENT", value: 20, maxDiscountPaise: null } });
    expect(p.listPaise).toBe(95_000);
    expect(p.extraPaise).toBe(9_900);
    expect(p.discountPaise).toBe(19_000); // 20% of the tests only
    expect(p.payablePaise).toBe(95_000 + 9_900 - 19_000);
  });

  it("caps a flat coupon at the test price and keeps the ₹1 floor", () => {
    const p = labOrderPrice({ itemPaise: [5_000], collectionFeePaise: 0, coupon: { kind: "FLAT", value: 20_000, maxDiscountPaise: null } });
    expect(p.discountPaise).toBe(4_900);
    expect(p.payablePaise).toBe(100);
  });

  it("creates a pay-first order with the coupon and collection fee", async () => {
    const { db, t } = setup({
      coupon: [{ id: "cp1", code: "LAB20", kind: "PERCENT", value: 20, maxDiscountPaise: null, isActive: true, scope: "LAB_TESTS", usedCount: 0, totalLimit: null, perUserLimit: 1, firstVisitOnly: false, specialityIds: [], doctorProfileIds: [] }],
    });
    const res = await createLabBooking(
      db,
      "u_pat",
      {
        testIds: ["t_cbc", "t_lipid"],
        mode: "HOME",
        idempotencyKey: "idem-lab-0001",
        slotStart: THU_7AM,
        addressLine: "Flat 4, Lake View, Koregaon Park",
        pincode: "411001",
        couponCode: "lab20",
      },
      createSandboxProvider(),
      NOW,
    );
    expect(res.booking.status).toBe("PENDING_PAYMENT");
    expect(res.booking.itemsPaise).toBe(95_000);
    expect(res.booking.collectionFeePaise).toBe(9_900);
    expect(res.booking.discountPaise).toBe(19_000);
    expect(res.booking.totalPaise).toBe(85_900);
    expect(res.checkout!.payment.amountPaise).toBe(85_900);
    expect(t.payment!.rows[0]).toMatchObject({ purpose: "LAB_TEST", couponCode: "LAB20", labBookingId: res.booking.id });
    expect(t.couponRedemption!.rows[0]).toMatchObject({ status: "RESERVED", discountPaise: 19_000 });
    expect(res.booking.items.map((i) => i.name)).toEqual(["Complete blood count", "Lipid profile"]);
  });

  it("rejects an appointment-only coupon on lab tests", async () => {
    const { db } = setup({
      coupon: [{ id: "cp2", code: "VISIT50", kind: "FLAT", value: 5_000, maxDiscountPaise: null, isActive: true, scope: "APPOINTMENTS", usedCount: 0, totalLimit: null, perUserLimit: 1, firstVisitOnly: false, specialityIds: [], doctorProfileIds: [] }],
    });
    await expect(
      createLabBooking(db, "u_pat", { testIds: ["t_cbc"], mode: "LAB_VISIT", idempotencyKey: "idem-lab-0002", slotStart: slotAt("2026-12-31T04:30:00Z"), couponCode: "VISIT50" }, createSandboxProvider(), NOW),
    ).rejects.toMatchObject({ code: "COUPON_NOT_APPLICABLE" });
  });
});

/* ---------------- Cart rules, pincode and slots ---------------- */

describe("cart, pincode and slots", () => {
  it("checks the pincode against the lab's collection area", () => {
    expect(pincodeServed(LAB, "411001")).toBe(true);
    expect(pincodeServed(LAB, " 411004 ")).toBe(true);
    expect(pincodeServed(LAB, "560001")).toBe(false);
    expect(pincodeServed(LAB, "41100")).toBe(false);
    expect(cleanPincodes(["411004", "bad", "411001", "411004", "011001"])).toEqual(["411001", "411004"]);
  });

  it("refuses home collection outside the area", async () => {
    const { db } = setup();
    await expect(
      createLabBooking(db, "u_pat", { testIds: ["t_cbc"], mode: "HOME", idempotencyKey: "idem-lab-0003", slotStart: THU_7AM, addressLine: "House 9, MG Road", pincode: "560001" }, createSandboxProvider(), NOW),
    ).rejects.toMatchObject({ code: "PINCODE_NOT_SERVED" });
  });

  it("keeps one lab per order and lab-only tests off home collection", async () => {
    const { db } = setup();
    await expect(
      createLabBooking(db, "u_pat", { testIds: ["t_cbc", "t_other"], mode: "LAB_VISIT", idempotencyKey: "idem-lab-0004", slotStart: THU_7AM }, createSandboxProvider(), NOW),
    ).rejects.toMatchObject({ code: "MIXED_LABS" });
    await expect(
      createLabBooking(db, "u_pat", { testIds: ["t_xray"], mode: "HOME", idempotencyKey: "idem-lab-0005", slotStart: THU_7AM, addressLine: "Flat 4, Lake View", pincode: "411001" }, createSandboxProvider(), NOW),
    ).rejects.toMatchObject({ code: "HOME_NOT_AVAILABLE" });
  });

  it("lists windows minus notice and full ones", () => {
    const booked = new Map([["w_home_wed_pm", 1]]);
    // Wed 09:00 IST, 2 h notice: the 07:00 window is too soon, the 15:00 one is full.
    expect(labSlotsForDay({ windows: WINDOWS as never, mode: "HOME", date: "2026-12-30", booked, noticeHours: 2, now: NOW })).toEqual([]);
    const thu = labSlotsForDay({ windows: WINDOWS as never, mode: "HOME", date: "2026-12-31", booked, noticeHours: 2, now: NOW });
    expect(thu).toEqual([{ windowId: "w_home_thu", start: THU_7AM, end: slotAt("2026-12-31T03:30:00Z"), left: 2 }]);
  });

  it("stops taking orders once a window is full", async () => {
    const { db } = setup();
    const body = (n: number) => ({ testIds: ["t_cbc"], mode: "HOME", idempotencyKey: `idem-cap-000${n}`, slotStart: THU_7AM, addressLine: "Flat 4, Lake View", pincode: "411001" });
    await createLabBooking(db, "u_pat", body(1), createSandboxProvider(), NOW);
    await createLabBooking(db, "u_pat", body(2), createSandboxProvider(), NOW);
    await expect(createLabBooking(db, "u_pat", body(3), createSandboxProvider(), NOW)).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });
  });
});

/* ---------------- Status and who may change it ---------------- */

function seedBooking(status: string, extra: Row = {}): Row {
  return {
    id: "lb1",
    patientUserId: "u_pat",
    familyMemberId: null,
    clinicId: LAB.id,
    status,
    mode: "HOME",
    windowId: "w_home_thu",
    slotStart: new Date(THU_7AM),
    slotEnd: new Date("2026-12-31T03:30:00Z"),
    itemsPaise: 35_000,
    collectionFeePaise: 9_900,
    discountPaise: 0,
    creditPaise: 0,
    totalPaise: 44_900,
    couponCode: null,
    contactPhone: null,
    addressLine: "Flat 4",
    pincode: "411001",
    reportRecordId: null,
    createdAt: new Date(NOW.getTime() - 3_600_000),
    ...extra,
  };
}

const paidPayment = { id: "pay1", labBookingId: "lb1", status: "PAID", amountPaise: 44_900, providerPaymentId: "pay_sandbox_1", payerUserId: "u_pat", createdAt: new Date() };

describe("lab status rules", () => {
  it("allows only the forward steps", () => {
    expect(labTransitionAllowed("BOOKED", "SAMPLE_COLLECTED")).toBe(true);
    expect(labTransitionAllowed("SAMPLE_COLLECTED", "PROCESSING")).toBe(true);
    expect(labTransitionAllowed("REPORT_READY", "COMPLETED")).toBe(true);
    expect(labTransitionAllowed("BOOKED", "COMPLETED")).toBe(false);
    expect(labTransitionAllowed("PROCESSING", "BOOKED")).toBe(false);
    expect(labTransitionAllowed("PENDING_PAYMENT", "SAMPLE_COLLECTED")).toBe(false);
  });

  it("lets only that lab's staff move an order", async () => {
    const { db, t } = setup({ labBooking: [seedBooking("BOOKED")], labBookingItem: [{ id: "i1", bookingId: "lb1", name: "Complete blood count", pricePaise: 35_000, kind: "TEST" }], payment: [paidPayment] });
    await expect(updateLabBookingStatus(db, "u_other_lab", "lb1", { status: "SAMPLE_COLLECTED" }, NOW)).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(updateLabBookingStatus(db, "u_pat", "lb1", { status: "SAMPLE_COLLECTED" }, NOW)).rejects.toMatchObject({ status: 403 });
    // Staff of this lab without the queue permission can't move or cancel orders.
    await expect(updateLabBookingStatus(db, "u_lab_desk", "lb1", { status: "SAMPLE_COLLECTED" }, NOW)).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    const moved = await updateLabBookingStatus(db, "u_lab", "lb1", { status: "SAMPLE_COLLECTED" }, NOW);
    expect(moved.status).toBe("SAMPLE_COLLECTED");
    expect(t.inAppNotification!.rows.some((n) => n.userId === "u_pat" && n.title === "Sample collected")).toBe(true);
    await expect(updateLabBookingStatus(db, "u_lab", "lb1", { status: "COMPLETED" }, NOW)).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("puts the report PDF in the patient's health record and tells them", async () => {
    const { db, t } = setup({ labBooking: [seedBooking("PROCESSING")], labBookingItem: [{ id: "i1", bookingId: "lb1", name: "Lipid profile", pricePaise: 60_000, kind: "TEST" }], payment: [paidPayment] });
    await expect(uploadLabReport(db, "u_lab", "lb1", { body: Buffer.from("not a pdf at all"), fileName: "r.txt" }, NOW)).rejects.toMatchObject({ code: "PDF_ONLY" });
    await expect(uploadLabReport(db, "u_other_lab", "lb1", { body: PDF, fileName: "r.pdf" }, NOW)).rejects.toMatchObject({ status: 403 });
    const done = await uploadLabReport(db, "u_lab", "lb1", { body: PDF, fileName: "lipid.pdf" }, NOW);
    expect(done.status).toBe("REPORT_READY");
    const rec = t.healthRecord!.rows[0]!;
    expect(rec).toMatchObject({ ownerUserId: "u_pat", kind: "lab_report", source: "clinic", sourceClinicId: LAB.id, contentType: "application/pdf" });
    expect(done.reportRecordId).toBe(rec.id);
    expect(t.inAppNotification!.rows.some((n) => n.userId === "u_pat" && n.title === "Your lab report is ready")).toBe(true);
  });

  it("refunds by the visit policy when the patient cancels, in full when the lab does", async () => {
    // Slot is 22 h away: inside the 24 h full-refund window → 50 %.
    const a = setup({ labBooking: [seedBooking("BOOKED")], payment: [{ ...paidPayment }] });
    const late = await cancelMyLabBooking(a.db, "u_pat", "lb1", createSandboxProvider(), NOW);
    expect(late.status).toBe("CANCELLED");
    expect(a.t.refund!.rows[0]).toMatchObject({ amountPaise: 22_450 });

    const b = setup({ labBooking: [seedBooking("SAMPLE_COLLECTED")], payment: [{ ...paidPayment }] });
    await expect(cancelMyLabBooking(b.db, "u_pat", "lb1", createSandboxProvider(), NOW)).rejects.toMatchObject({ code: "INVALID_STATE" });
    await expect(cancelLabBookingByLab(b.db, "u_other_lab", "lb1", {}, createSandboxProvider(), NOW)).rejects.toMatchObject({ status: 403 });
    await cancelLabBookingByLab(b.db, "u_lab", "lb1", { reason: "Sample was damaged." }, createSandboxProvider(), NOW);
    expect(b.t.refund!.rows[0]).toMatchObject({ amountPaise: 44_900 });
  });
});

/* ---------------- Booking widget ---------------- */

describe("embed allowed sites", () => {
  it("matches listed hosts, www and wildcard subdomains over https only", () => {
    const domains = normalizeEmbedDomains(["https://DrMehta.in/contact", "*.sunrise-clinic.com", "not a domain"]);
    expect(domains).toEqual(["drmehta.in", "*.sunrise-clinic.com"]);
    expect(embedOriginAllowed(domains, "https://drmehta.in")).toBe(true);
    expect(embedOriginAllowed(domains, "https://www.drmehta.in")).toBe(true);
    expect(embedOriginAllowed(domains, "https://book.sunrise-clinic.com")).toBe(true);
    expect(embedOriginAllowed(domains, "https://sunrise-clinic.com")).toBe(true);
    expect(embedOriginAllowed(domains, "http://drmehta.in")).toBe(false);
    expect(embedOriginAllowed(domains, "https://evil-drmehta.in")).toBe(false);
    expect(embedOriginAllowed(domains, "https://drmehta.in.evil.com")).toBe(false);
    expect(embedOriginAllowed([], "https://drmehta.in")).toBe(false);
  });

  it("builds frame-ancestors with self plus the sites", () => {
    expect(embedFrameAncestors([])).toBe("frame-ancestors 'self'");
    expect(embedFrameAncestors(["drmehta.in", "*.sunrise-clinic.com"])).toBe(
      "frame-ancestors 'self' https://drmehta.in https://www.drmehta.in https://sunrise-clinic.com https://*.sunrise-clinic.com",
    );
  });
});

/* ---------------- Listing reach ---------------- */

describe("listing reach", () => {
  const campaign = { id: "rc1", doctorProfileId: "d1", status: "ACTIVE", viewsPurchased: 3, viewsDelivered: 0, clicks: 0, endsAt: null, doctor: { userId: "u_doc" } };
  const reach = () =>
    makeTestDb(
      { reachCampaign: [{ ...campaign }], doctorProfile: [{ id: "d1" }], listingStatDay: [], inAppNotification: [], notificationPreference: [], userDevice: [] },
      { hydrate: (name, row) => (name === "reachCampaign" ? { ...row, doctor: { userId: "u_doc" } } : row) },
    );
  const ev = (t: "i" | "c" = "i") => ({ events: [{ d: "d1", c: "rc1", p: "sponsored", t }] });

  it("filters bots", () => {
    expect(isBotUserAgent("Googlebot/2.1 (+http://www.google.com/bot.html)")).toBe(true);
    expect(isBotUserAgent("curl/8.5.0")).toBe(true);
    expect(isBotUserAgent("")).toBe(true);
    expect(isBotUserAgent(CHROME)).toBe(false);
  });

  it("counts a viewer once per day and stops at the package's views", async () => {
    const { db, t } = reach();
    const store = createMemoryReachStore();
    const viewer = (ip: string) => ({ ip, userAgent: CHROME });
    expect((await recordListingEvents(db, store, ev(), viewer("1.1.1.1"), NOW)).accepted).toBe(1);
    expect((await recordListingEvents(db, store, ev(), viewer("1.1.1.1"), NOW)).duplicate).toBe(1);
    expect((await recordListingEvents(db, store, ev(), { userAgent: "Googlebot/2.1 (+http://www.google.com/bot.html)", ip: "9.9.9.9" }, NOW)).bot).toBe(true);
    await recordListingEvents(db, store, ev(), viewer("2.2.2.2"), NOW);
    await recordListingEvents(db, store, ev(), viewer("3.3.3.3"), NOW);
    // Quota is 3: the fourth person's view is dropped, never charged.
    const over = await recordListingEvents(db, store, ev(), viewer("4.4.4.4"), NOW);
    expect(over).toMatchObject({ accepted: 0, dropped: 1 });
    await recordListingEvents(db, store, ev("c"), viewer("2.2.2.2"), NOW);
    // Next day the same person counts again (but the package is used up).
    const tomorrow = new Date(NOW.getTime() + 86_400_000);
    expect((await recordListingEvents(db, store, ev(), viewer("1.1.1.1"), tomorrow)).dropped).toBe(1);

    const flushed = await flushListingEvents(db, store, NOW);
    expect(flushed.completed).toBe(1);
    const c = t.reachCampaign!.rows[0]!;
    expect(c).toMatchObject({ viewsDelivered: 3, clicks: 1, status: "COMPLETED" });
    expect(t.inAppNotification!.rows.some((n) => n.userId === "u_doc")).toBe(true);
  });

  it("drops events for a campaign of another doctor", async () => {
    const { db } = reach();
    const r = await recordListingEvents(db, createMemoryReachStore(), { events: [{ d: "d_other", c: "rc1", p: "sponsored", t: "i" }] }, { ip: "5.5.5.5", userAgent: CHROME }, NOW);
    expect(r.dropped).toBe(1);
  });
});

/* ---------------- Wellness ---------------- */

describe("wellness reminders", () => {
  const base = {
    waterOn: true,
    waterEveryMin: 120,
    moveOn: true,
    moveEveryMin: 60,
    dayStartMin: 8 * 60,
    dayEndMin: 21 * 60,
    checkupOn: true,
    checkupEveryMonths: 6,
    quietStartMin: null as number | null,
    quietEndMin: null as number | null,
    lastWaterAt: null as Date | null,
    lastMoveAt: null as Date | null,
    checkupNudgedFor: null as string | null,
  };
  const at = (hh: number, mm = 0) => new Date(Date.UTC(2026, 11, 30, hh, mm) - 330 * 60_000);

  it("sends nothing in quiet hours, even across midnight", () => {
    const s = { ...base, dayStartMin: 0, dayEndMin: 1439, quietStartMin: 22 * 60, quietEndMin: 7 * 60 };
    expect(dueWellnessReminders(s, at(23, 30), null)).toEqual([]);
    expect(dueWellnessReminders(s, at(6, 50), null)).toEqual([]);
    expect(dueWellnessReminders(s, at(7, 5), null)).toEqual(["water", "move"]);
    const lunch = { ...base, quietStartMin: 13 * 60, quietEndMin: 14 * 60 };
    expect(dueWellnessReminders(lunch, at(13, 30), null)).toEqual([]);
  });

  it("repeats at the interval inside the patient's day", () => {
    const s = { ...base, lastWaterAt: at(9, 0), lastMoveAt: at(9, 0) };
    expect(dueWellnessReminders(s, at(9, 30), null)).toEqual([]);
    expect(dueWellnessReminders(s, at(10, 0), null)).toEqual(["move"]);
    expect(dueWellnessReminders(s, at(11, 0), null)).toEqual(["water", "move"]);
    expect(dueWellnessReminders(s, at(21, 30), null)).toEqual([]);
  });

  it("nudges a checkup once, from the last visit plus the interval", () => {
    const visit = new Date("2026-06-15T05:00:00Z");
    expect(checkupDueDate(visit, 6)).toBe("2026-12-15");
    const s = { ...base, waterOn: false, moveOn: false };
    expect(dueWellnessReminders(s, at(9, 0), visit)).toEqual([]); // before 10 am
    expect(dueWellnessReminders(s, at(10, 30), visit)).toEqual(["checkup"]);
    expect(dueWellnessReminders({ ...s, checkupNudgedFor: "2026-12-15" }, at(10, 30), visit)).toEqual([]);
    expect(dueWellnessReminders(s, at(10, 30), null)).toEqual([]);
  });
});
