import { getSmsBrand } from "../notifications/sms-brand";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { channelEnabled, notifyUser } from "../engagement/inbox";
import { getSmsProvider } from "../notifications/sms-provider";

/* ---------------- Stock maths (pure) ---------------- */

/** Reorder thresholds offered on the medicine form. */
export const REFILL_AT_OPTIONS = [3, 5, 7, 10] as const;
export const REFILL_NOTE_MAX = 300;

/** Whole days the stock lasts at `timesPerDay` doses a day. Null when unknown. */
export function stockDaysLeft(pillsLeft: number | null | undefined, timesPerDay: number): number | null {
  if (pillsLeft == null || !Number.isFinite(pillsLeft) || timesPerDay <= 0) return null;
  return Math.max(0, Math.floor(Math.max(0, pillsLeft) / timesPerDay));
}

/** ok → mint, low → amber, out → rose. */
export function stockLevel(pillsLeft: number | null | undefined, refillAtPills: number): "ok" | "low" | "out" | null {
  if (pillsLeft == null) return null;
  if (pillsLeft <= 0) return "out";
  return pillsLeft <= refillAtPills ? "low" : "ok";
}

/**
 * Change in stock when a dose's status moves from `prev` to `next`
 * ("taken" | "skipped" | null for no log). Marking taken uses one; undoing a
 * taken dose (or switching it to skipped) puts it back.
 */
export function doseStockDelta(prev: string | null | undefined, next: string | null | undefined): -1 | 0 | 1 {
  const was = prev === "taken";
  const now = next === "taken";
  if (!was && now) return -1;
  if (was && !now) return 1;
  return 0;
}

/** Apply a delta to the stock; never below 0, unknown stock stays unknown. */
export function applyStockDelta(pillsLeft: number | null, delta: number): number | null {
  if (pillsLeft == null) return null;
  return Math.max(0, pillsLeft + delta);
}

/** Clean the stock inputs from a form. Undefined = leave as is. */
export function normaliseStockInput(input: { pillsLeft?: unknown; refillAtPills?: unknown }): {
  pillsLeft?: number | null;
  refillAtPills?: number;
} {
  const out: { pillsLeft?: number | null; refillAtPills?: number } = {};
  if (input.pillsLeft !== undefined) {
    if (input.pillsLeft === null || input.pillsLeft === "") out.pillsLeft = null;
    else {
      const n = Math.round(Number(input.pillsLeft));
      if (!Number.isFinite(n) || n < 0 || n > 9999) {
        throw new AuthorizationError("VALIDATION_ERROR", "Enter how many are left, from 0 to 9999.", 400);
      }
      out.pillsLeft = n;
    }
  }
  if (input.refillAtPills !== undefined && input.refillAtPills !== null && input.refillAtPills !== "") {
    const n = Number(input.refillAtPills);
    if (!(REFILL_AT_OPTIONS as readonly number[]).includes(n)) {
      throw new AuthorizationError("VALIDATION_ERROR", "Pick when to be reminded to reorder.", 400);
    }
    out.refillAtPills = n;
  }
  return out;
}

/** One open request per reminder, and only for medicines from a prescription. */
export function assertCanRequestRefill(input: { fromPrescription: boolean; doctorKnown: boolean; openRequests: number }) {
  if (!input.fromPrescription || !input.doctorKnown) {
    throw new AuthorizationError(
      "REFILL_NOT_FROM_RX",
      "Refill requests work for medicines added from a prescription.",
      400,
    );
  }
  if (input.openRequests > 0) {
    throw new AuthorizationError("REFILL_ALREADY_OPEN", "You've already asked for this refill. Your doctor will reply soon.", 409);
  }
}

/* ---------------- Patient: stock and refill requests ---------------- */

/** Count stock down/up after a dose log change. Never goes below 0. */
export async function adjustStockForDose(
  db: PrismaClient,
  reminderId: string,
  prevStatus: string | null | undefined,
  nextStatus: string | null | undefined,
) {
  const delta = doseStockDelta(prevStatus, nextStatus);
  if (delta === -1) {
    await db.medicineReminder.updateMany({
      where: { id: reminderId, pillsLeft: { gt: 0 } },
      data: { pillsLeft: { decrement: 1 } },
    });
  } else if (delta === 1) {
    await db.medicineReminder.updateMany({
      where: { id: reminderId, pillsLeft: { not: null } },
      data: { pillsLeft: { increment: 1 } },
    });
  }
}

/** The prescribing doctor for a reminder made from a prescription line. */
async function prescribingDoctor(db: PrismaClient, prescriptionItemId: string | null) {
  if (!prescriptionItemId) return null;
  const item = await db.prescriptionItem.findUnique({
    where: { id: prescriptionItemId },
    select: {
      prescription: {
        select: {
          id: true,
          createdAt: true,
          doctorProfileId: true,
          doctor: { select: { userId: true, displayName: true, user: { select: { name: true } } } },
        },
      },
    },
  });
  return item?.prescription ?? null;
}

export type RefillDto = {
  id: string;
  reminderId: string;
  medicineName: string;
  note: string | null;
  status: "REQUESTED" | "APPROVED" | "DECLINED";
  doctorNote: string | null;
  respondedAt: string | null;
  createdAt: string;
};

function toRefillDto(r: {
  id: string;
  reminderId: string;
  medicineName: string;
  note: string | null;
  status: "REQUESTED" | "APPROVED" | "DECLINED";
  doctorNote: string | null;
  respondedAt: Date | null;
  createdAt: Date;
}): RefillDto {
  return {
    id: r.id,
    reminderId: r.reminderId,
    medicineName: r.medicineName,
    note: r.note,
    status: r.status,
    doctorNote: r.doctorNote,
    respondedAt: r.respondedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

/** Latest refill request per reminder, for the medicines page. */
export async function latestRefillsByReminder(db: PrismaClient, userId: string, reminderIds: string[]) {
  if (!reminderIds.length) return new Map<string, RefillDto>();
  const rows = await db.refillRequest.findMany({
    where: { userId, reminderId: { in: reminderIds } },
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  const out = new Map<string, RefillDto>();
  for (const r of rows) if (!out.has(r.reminderId)) out.set(r.reminderId, toRefillDto(r));
  return out;
}

/** "Ask my doctor for a refill". */
export async function requestRefill(
  db: PrismaClient,
  userId: string,
  input: { reminderId: string; note?: string | null },
): Promise<RefillDto> {
  const r = await db.medicineReminder.findFirst({ where: { id: input.reminderId, userId } });
  if (!r) throw new AuthorizationError("NOT_FOUND", "Reminder not found.", 404);
  const note = input.note?.trim() || null;
  if (note && note.length > REFILL_NOTE_MAX) {
    throw new AuthorizationError("VALIDATION_ERROR", `Keep the note under ${REFILL_NOTE_MAX} characters.`, 400);
  }
  const rx = await prescribingDoctor(db, r.prescriptionItemId);
  const openRequests = await db.refillRequest.count({ where: { reminderId: r.id, status: "REQUESTED" } });
  assertCanRequestRefill({ fromPrescription: Boolean(r.prescriptionItemId), doctorKnown: Boolean(rx), openRequests });
  const row = await db.refillRequest.create({
    data: {
      reminderId: r.id,
      userId,
      doctorProfileId: rx!.doctorProfileId,
      medicineName: r.medicineName,
      note,
    },
  });
  const patient = await db.user.findUnique({ where: { id: userId }, select: { name: true } });
  await notifyUser(db, {
    userId: rx!.doctor.userId,
    kind: "health",
    title: `Refill request: ${r.medicineName}`,
    body: `${patient?.name ?? "A patient"} asked to continue ${r.medicineName}${r.dosage ? ` (${r.dosage})` : ""}.`,
    href: "/doctor/refills",
  });
  return toRefillDto(row);
}

/** Withdraw an open request. */
export async function cancelRefill(db: PrismaClient, userId: string, id: string) {
  const res = await db.refillRequest.deleteMany({ where: { id, userId, status: "REQUESTED" } });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Request not found.", 404);
  return { ok: true as const };
}

/** Everything the printable refill slip shows. Owner only, approved only. */
export async function refillSlip(db: PrismaClient, userId: string, id: string) {
  const req = await db.refillRequest.findFirst({ where: { id, userId, status: "APPROVED" } });
  if (!req) throw new AuthorizationError("NOT_FOUND", "Approved refill not found.", 404);
  const reminder = await db.medicineReminder.findFirst({ where: { id: req.reminderId, userId } });
  const item = reminder?.prescriptionItemId
    ? await db.prescriptionItem.findUnique({
        where: { id: reminder.prescriptionItemId },
        select: {
          dosage: true,
          frequency: true,
          duration: true,
          instructions: true,
          prescription: {
            select: {
              createdAt: true,
              rxNumber: true,
              versions: { where: { replacedAt: null }, select: { verifyCode: true }, take: 1 },
              doctor: {
                select: {
                  displayName: true,
                  registrationNumber: true,
                  registrationCouncil: true,
                  user: { select: { name: true } },
                },
              },
            },
          },
        },
      })
    : null;
  const [user, member] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    reminder?.familyMemberId
      ? db.patientFamilyMember.findFirst({
          where: { id: reminder.familyMemberId, patientProfile: { userId } },
          select: { fullName: true, relationship: true },
        })
      : null,
  ]);
  const doctor = item?.prescription.doctor;
  return {
    id: req.id,
    patientName: member && member.relationship !== "SELF" ? member.fullName : (user?.name ?? ""),
    medicineName: req.medicineName,
    dosage: item?.dosage || reminder?.dosage || null,
    frequency: item?.frequency ?? null,
    instructions: item?.instructions || reminder?.instructions || null,
    doctorName: doctor ? doctor.displayName?.trim() || doctor.user.name : null,
    registrationNumber: doctor?.registrationNumber ?? null,
    registrationCouncil: doctor?.registrationCouncil ?? null,
    prescribedOn: item?.prescription.createdAt.toISOString() ?? null,
    rxNumber: item?.prescription.rxNumber ?? null,
    verifyCode: item?.prescription.versions[0]?.verifyCode ?? null,
    approvedOn: (req.respondedAt ?? req.updatedAt).toISOString(),
    doctorNote: req.doctorNote,
  };
}

/* ---------------- Doctor: inbox ---------------- */

async function doctorProfileFor(db: PrismaClient, doctorUserId: string) {
  const d = await db.doctorProfile.findUnique({ where: { userId: doctorUserId }, select: { id: true } });
  if (!d) throw new AuthorizationError("DOCTOR_PROFILE_MISSING", "Doctor profile not found.", 404);
  return d;
}

export async function countOpenRefills(db: PrismaClient, doctorUserId: string): Promise<number> {
  const d = await db.doctorProfile.findUnique({ where: { userId: doctorUserId }, select: { id: true } });
  if (!d) return 0;
  return db.refillRequest.count({ where: { doctorProfileId: d.id, status: "REQUESTED" } });
}

export type DoctorRefillRow = RefillDto & {
  patientName: string;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  prescription: {
    id: string;
    date: string;
    notes: string | null;
    items: { medicineName: string; dosage: string; frequency: string; duration: string }[];
  } | null;
  lastVisitAt: string | null;
};

/** Requests addressed to this doctor: open ones first, then the last 60 answered. */
export async function listDoctorRefills(db: PrismaClient, doctorUserId: string, take = 60): Promise<DoctorRefillRow[]> {
  const d = await doctorProfileFor(db, doctorUserId);
  const [open, done] = await Promise.all([
    db.refillRequest.findMany({ where: { doctorProfileId: d.id, status: "REQUESTED" }, orderBy: { createdAt: "asc" }, take: 200 }),
    db.refillRequest.findMany({
      where: { doctorProfileId: d.id, status: { not: "REQUESTED" } },
      orderBy: { respondedAt: "desc" },
      take,
    }),
  ]);
  const rows = [...open, ...done];
  const reminders = await db.medicineReminder.findMany({
    where: { id: { in: rows.map((r) => r.reminderId) } },
    select: { id: true, userId: true, familyMemberId: true, dosage: true, prescriptionItemId: true },
  });
  const remById = new Map(reminders.map((r) => [r.id, r]));
  const itemIds = reminders.map((r) => r.prescriptionItemId).filter((x): x is string => Boolean(x));
  const items = await db.prescriptionItem.findMany({
    where: { id: { in: itemIds }, prescription: { doctorProfileId: d.id } },
    select: {
      id: true,
      dosage: true,
      frequency: true,
      duration: true,
      prescription: {
        select: {
          id: true,
          createdAt: true,
          notes: true,
          items: {
            orderBy: { sortOrder: "asc" },
            select: { medicineName: true, dosage: true, frequency: true, duration: true },
          },
        },
      },
    },
  });
  const itemById = new Map(items.map((i) => [i.id, i]));
  const userIds = [...new Set(rows.map((r) => r.userId))];
  const memberIds = reminders.map((r) => r.familyMemberId).filter((x): x is string => Boolean(x));
  const [users, members, visits] = await Promise.all([
    db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }),
    db.patientFamilyMember.findMany({ where: { id: { in: memberIds } }, select: { id: true, fullName: true, relationship: true } }),
    db.appointment.groupBy({
      by: ["patientUserId"],
      where: { doctorProfileId: d.id, patientUserId: { in: userIds }, status: "COMPLETED" },
      _max: { startsAt: true },
    }),
  ]);
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const memberById = new Map(members.map((m) => [m.id, m]));
  const lastVisit = new Map(visits.map((v) => [v.patientUserId, v._max.startsAt]));
  return rows.map((r) => {
    const rem = remById.get(r.reminderId);
    const item = rem?.prescriptionItemId ? itemById.get(rem.prescriptionItemId) : undefined;
    const member = rem?.familyMemberId ? memberById.get(rem.familyMemberId) : undefined;
    const base = userName.get(r.userId) ?? "Patient";
    return {
      ...toRefillDto(r),
      patientName: member && member.relationship !== "SELF" ? `${member.fullName} (for ${base})` : base,
      dosage: item?.dosage || rem?.dosage || null,
      frequency: item?.frequency ?? null,
      duration: item?.duration ?? null,
      prescription: item
        ? {
            id: item.prescription.id,
            date: item.prescription.createdAt.toISOString(),
            notes: item.prescription.notes,
            items: item.prescription.items,
          }
        : null,
      lastVisitAt: lastVisit.get(r.userId)?.toISOString() ?? null,
    };
  });
}

/** Approve (optional note) or decline (note required) a request addressed to this doctor. */
export async function respondToRefill(
  db: PrismaClient,
  doctorUserId: string,
  id: string,
  input: { decision: "APPROVED" | "DECLINED"; note?: string | null },
  now = new Date(),
): Promise<RefillDto> {
  const d = await doctorProfileFor(db, doctorUserId);
  if (input.decision !== "APPROVED" && input.decision !== "DECLINED") {
    throw new AuthorizationError("VALIDATION_ERROR", "Approve or decline the request.", 400);
  }
  const note = input.note?.trim() || null;
  if (note && note.length > REFILL_NOTE_MAX) {
    throw new AuthorizationError("VALIDATION_ERROR", `Keep the note under ${REFILL_NOTE_MAX} characters.`, 400);
  }
  if (input.decision === "DECLINED" && !note) {
    throw new AuthorizationError("VALIDATION_ERROR", "Add a short note so the patient knows what to do next.", 400);
  }
  const res = await db.refillRequest.updateMany({
    where: { id, doctorProfileId: d.id, status: "REQUESTED" },
    data: { status: input.decision, doctorNote: note, respondedAt: now },
  });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Open request not found.", 404);
  const row = await db.refillRequest.findUniqueOrThrow({ where: { id } });
  await notifyUser(
    db,
    {
      userId: row.userId,
      kind: "health",
      title: input.decision === "APPROVED" ? `Refill approved: ${row.medicineName}` : `Refill not approved: ${row.medicineName}`,
      body: note ?? (input.decision === "APPROVED" ? "Show the approval with your original prescription at the pharmacy." : null),
      href: "/patient/medicines",
    },
    { now },
  );
  return toRefillDto(row);
}

/* ---------------- Sweep: low stock ---------------- */

/**
 * Sweep step: once per low spell, tell the patient a medicine is running low
 * (pillsLeft ≤ refillAtPills). Raising the stock above the point clears the
 * marker so the next low spell nudges again.
 */
export async function sendLowStockNudges(db: PrismaClient, now = new Date()): Promise<{ lowStockNudges: number }> {
  // Stock raised again (by the patient, or an undo): ready for the next nudge.
  await db.$executeRaw`UPDATE medicine_reminder SET "lowStockNudgedAt" = NULL
    WHERE "lowStockNudgedAt" IS NOT NULL AND ("pillsLeft" IS NULL OR "pillsLeft" > "refillAtPills")`.catch(() => undefined);
  const rows = await db.medicineReminder.findMany({
    where: { active: true, lowStockNudgedAt: null, pillsLeft: { not: null } },
    select: { id: true, userId: true, medicineName: true, pillsLeft: true, refillAtPills: true, times: true },
    take: 2000,
  });
  let lowStockNudges = 0;
  for (const r of rows) {
    if (r.pillsLeft == null || r.pillsLeft > r.refillAtPills) continue;
    // Claim first so two sweeps never both send.
    const claimed = await db.medicineReminder.updateMany({
      where: { id: r.id, lowStockNudgedAt: null },
      data: { lowStockNudgedAt: now },
    });
    if (!claimed.count) continue;
    const days = stockDaysLeft(r.pillsLeft, r.times.length);
    const title = r.pillsLeft <= 0 ? `${r.medicineName} has run out` : `${r.medicineName} is running low`;
    const body =
      r.pillsLeft <= 0
        ? "Reorder soon, or ask your doctor for a refill."
        : `${r.pillsLeft} left${days != null ? `, about ${days} ${days === 1 ? "day" : "days"}` : ""}. Time to reorder.`;
    await notifyUser(db, { userId: r.userId, kind: "reminder", title, body, href: "/patient/medicines" }, { now });
    try {
      if (await channelEnabled(db, r.userId, "sms", now)) {
        const user = await db.user.findUnique({ where: { id: r.userId }, select: { phone: true } });
        const to = user?.phone?.trim();
        if (to) await getSmsProvider().send({ to, body: `${await getSmsBrand(db)}: ${title}. ${body}`, channel: "sms" });
      }
    } catch {
      /* best effort */
    }
    lowStockNudges += 1;
  }
  return { lowStockNudges };
}
