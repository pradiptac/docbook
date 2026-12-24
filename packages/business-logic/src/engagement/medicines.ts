import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";
import {
  adjustStockForDose,
  latestRefillsByReminder,
  normaliseStockInput,
  stockDaysLeft,
  stockLevel,
  type RefillDto,
} from "../refills/refills";

const SLOT_TIMES = { morning: "08:00", noon: "14:00", evening: "20:00", night: "21:30" } as const;

/**
 * Turn a prescription frequency into IST reminder times.
 * Understands OD/BD/TDS/QID, "1-0-1" style, "twice daily", "at night", etc.
 */
export function timesFromFrequency(frequency: string): string[] {
  const f = frequency.trim().toLowerCase();
  const pattern = /^(\d)\s*-\s*(\d)\s*-\s*(\d)(?:\s*-\s*(\d))?/.exec(f);
  if (pattern) {
    const [, m, a, e, n] = pattern;
    const out: string[] = [];
    if (m !== "0") out.push(SLOT_TIMES.morning);
    if (a !== "0") out.push(SLOT_TIMES.noon);
    if (e !== "0") out.push(n === undefined ? "21:00" : SLOT_TIMES.evening);
    if (n !== undefined && n !== "0") out.push(SLOT_TIMES.night);
    return out.length ? out : [SLOT_TIMES.morning];
  }
  if (/\b(qid|four times|4 times)\b/.test(f)) return ["08:00", "12:00", "16:00", "21:00"];
  if (/\b(tds|tid|thrice|three times|3 times)\b/.test(f)) return ["08:00", "14:00", "21:00"];
  if (/\b(bd|bid|twice|two times|2 times)\b/.test(f)) return ["09:00", "21:00"];
  if (/\b(hs|bedtime|at night|night)\b/.test(f)) return ["21:30"];
  if (/\b(sos|as needed|when required|prn)\b/.test(f)) return [];
  // Reminders are daily; a weekly dose would ring every day, so leave it out.
  if (/\b(once a week|weekly|per week|a week)\b/.test(f)) return [];
  return ["09:00"];
}

/** Days from "5 days", "2 weeks", "1 month", "10d". Null = ongoing / unknown. */
export function daysFromDuration(duration: string): number | null {
  const d = duration.trim().toLowerCase();
  if (/(continue|ongoing|long term|lifelong)/.test(d)) return null;
  const m = /(\d+)\s*(d|day|days|w|wk|week|weeks|m|mo|month|months)?\b/.exec(d);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] ?? "d";
  if (unit.startsWith("w")) return n * 7;
  if (unit.startsWith("m")) return n * 30;
  return n;
}

export type ReminderDto = {
  id: string;
  medicineName: string;
  dosage: string | null;
  instructions: string | null;
  times: string[];
  startDate: string;
  endDate: string | null;
  active: boolean;
  daysLeft: number | null;
  /** Tablets or doses left; null when not tracked. */
  pillsLeft: number | null;
  refillAtPills: number;
  /** Days the stock lasts at the current times per day. */
  stockDaysLeft: number | null;
  stockLevel: "ok" | "low" | "out" | null;
  /** Made from a prescription line, so the doctor can be asked for a refill. */
  fromPrescription: boolean;
  /** Latest refill request for this medicine. */
  refill: RefillDto | null;
};

function toDto(r: {
  id: string;
  medicineName: string;
  dosage: string | null;
  instructions: string | null;
  times: string[];
  startDate: Date;
  endDate: Date | null;
  active: boolean;
  pillsLeft?: number | null;
  refillAtPills?: number;
  prescriptionItemId?: string | null;
}, today: string, refill: RefillDto | null = null): ReminderDto {
  const end = r.endDate?.toISOString().slice(0, 10) ?? null;
  const daysLeft = end
    ? Math.max(0, Math.round((dateOnly(end).getTime() - dateOnly(today).getTime()) / 86_400_000) + 1)
    : null;
  return {
    id: r.id,
    medicineName: r.medicineName,
    dosage: r.dosage,
    instructions: r.instructions,
    times: r.times,
    startDate: r.startDate.toISOString().slice(0, 10),
    endDate: end,
    active: r.active,
    daysLeft,
    pillsLeft: r.pillsLeft ?? null,
    refillAtPills: r.refillAtPills ?? 5,
    stockDaysLeft: stockDaysLeft(r.pillsLeft, r.times.length),
    stockLevel: stockLevel(r.pillsLeft, r.refillAtPills ?? 5),
    fromPrescription: Boolean(r.prescriptionItemId),
    refill,
  };
}

/** "Remind me" for every line of a prescription the patient owns. Idempotent per line. */
export async function remindersFromPrescription(
  db: PrismaClient,
  userId: string,
  prescriptionId: string,
  now = new Date(),
): Promise<{ created: number; skipped: number }> {
  const rx = await db.prescription.findFirst({
    where: { id: prescriptionId, patientUserId: userId },
    include: { items: true, appointment: { select: { familyMemberId: true } } },
  });
  if (!rx) throw new AuthorizationError("NOT_FOUND", "Prescription not found.", 404);
  const today = istDateString(now);
  let created = 0;
  let skipped = 0;
  for (const item of rx.items) {
    const times = timesFromFrequency(item.frequency);
    const existing = await db.medicineReminder.findFirst({ where: { userId, prescriptionItemId: item.id } });
    if (existing || times.length === 0) {
      skipped += 1;
      continue;
    }
    const days = daysFromDuration(item.duration);
    await db.medicineReminder.create({
      data: {
        userId,
        familyMemberId: rx.appointment.familyMemberId,
        prescriptionItemId: item.id,
        medicineName: item.medicineName,
        dosage: item.dosage || null,
        instructions: item.instructions || null,
        times,
        startDate: dateOnly(today),
        endDate: days ? dateOnly(istDateString(now, days - 1)) : null,
      },
    });
    created += 1;
  }
  return { created, skipped };
}

/**
 * Keep the patient's medicine reminders in step with a signed prescription:
 * new lines get a reminder, changed lines update theirs (matched by line or
 * by medicine name from the previous version), dropped lines stop.
 * Called after every signing, so reminders turn on without the patient asking.
 */
export async function syncPrescriptionReminders(
  db: PrismaClient,
  prescriptionId: string,
  previousItems: { id: string; medicineName: string }[] = [],
  now = new Date(),
): Promise<{ created: number; updated: number; stopped: number }> {
  const rx = await db.prescription.findUnique({
    where: { id: prescriptionId },
    include: { items: { orderBy: { sortOrder: "asc" } }, appointment: { select: { familyMemberId: true } } },
  });
  if (!rx) return { created: 0, updated: 0, stopped: 0 };
  const userId = rx.patientUserId;
  const ids = [...new Set([...previousItems.map((i) => i.id), ...rx.items.map((i) => i.id)])];
  const existing = ids.length
    ? await db.medicineReminder.findMany({ where: { userId, prescriptionItemId: { in: ids } } })
    : [];
  const prevName = new Map(previousItems.map((i) => [i.id, i.medicineName.trim().toLowerCase()]));
  const used = new Set<string>();
  const today = istDateString(now);
  let created = 0;
  let updated = 0;
  let stopped = 0;
  for (const item of rx.items) {
    const name = item.medicineName.trim().toLowerCase();
    const match =
      existing.find((r) => !used.has(r.id) && r.prescriptionItemId === item.id) ??
      existing.find((r) => !used.has(r.id) && prevName.get(r.prescriptionItemId ?? "") === name);
    const times = timesFromFrequency(item.frequency);
    const days = daysFromDuration(item.duration);
    if (match) used.add(match.id);
    if (!times.length) {
      if (match?.active) {
        await db.medicineReminder.update({ where: { id: match.id }, data: { active: false, prescriptionItemId: item.id } });
        stopped += 1;
      }
      continue;
    }
    if (match) {
      const start = match.startDate.toISOString().slice(0, 10);
      await db.medicineReminder.update({
        where: { id: match.id },
        data: {
          prescriptionItemId: item.id,
          medicineName: item.medicineName,
          dosage: item.dosage || null,
          instructions: item.instructions || null,
          times,
          endDate: days ? dateOnly(istDateString(new Date(`${start}T06:30:00Z`), days - 1)) : null,
          active: true,
        },
      });
      updated += 1;
    } else {
      await db.medicineReminder.create({
        data: {
          userId,
          familyMemberId: rx.appointment.familyMemberId,
          prescriptionItemId: item.id,
          medicineName: item.medicineName,
          dosage: item.dosage || null,
          instructions: item.instructions || null,
          times,
          startDate: dateOnly(today),
          endDate: days ? dateOnly(istDateString(now, days - 1)) : null,
        },
      });
      created += 1;
    }
  }
  for (const r of existing) {
    if (used.has(r.id) || !r.active) continue;
    await db.medicineReminder.update({ where: { id: r.id }, data: { active: false } });
    stopped += 1;
  }
  return { created, updated, stopped };
}

export async function addReminder(
  db: PrismaClient,
  userId: string,
  input: {
    medicineName: string;
    dosage?: string | null;
    times: string[];
    days?: number | null;
    pillsLeft?: unknown;
    refillAtPills?: unknown;
  },
  now = new Date(),
): Promise<ReminderDto> {
  const name = input.medicineName?.trim();
  const times = [...new Set((input.times ?? []).filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort();
  if (!name) throw new AuthorizationError("VALIDATION_ERROR", "Enter the medicine name.", 400);
  if (!times.length) throw new AuthorizationError("VALIDATION_ERROR", "Pick at least one time.", 400);
  const days = input.days ? Math.min(365, Math.max(1, Math.round(input.days))) : null;
  const stock = normaliseStockInput({ pillsLeft: input.pillsLeft, refillAtPills: input.refillAtPills });
  const today = istDateString(now);
  const row = await db.medicineReminder.create({
    data: {
      userId,
      medicineName: name.slice(0, 120),
      dosage: input.dosage?.trim().slice(0, 60) || null,
      times,
      startDate: dateOnly(today),
      endDate: days ? dateOnly(istDateString(now, days - 1)) : null,
      ...(stock.pillsLeft != null ? { pillsLeft: stock.pillsLeft } : {}),
      ...(stock.refillAtPills !== undefined ? { refillAtPills: stock.refillAtPills } : {}),
    },
  });
  return toDto(row, today);
}

export type DoseSlot = {
  reminderId: string;
  medicineName: string;
  dosage: string | null;
  instructions: string | null;
  time: string;
  status: "taken" | "skipped" | "due" | "upcoming" | "missed";
};

/** Reminders plus today's dose checklist. */
export async function medicineDashboard(
  db: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<{ reminders: ReminderDto[]; today: DoseSlot[]; adherence7d: number | null }> {
  const today = istDateString(now);
  const rows = await db.medicineReminder.findMany({
    where: { userId },
    orderBy: [{ active: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  const refills = await latestRefillsByReminder(db, userId, rows.map((r) => r.id));
  const reminders = rows.map((r) => toDto(r, today, refills.get(r.id) ?? null));
  const activeToday = rows.filter(
    (r) =>
      r.active &&
      r.startDate.toISOString().slice(0, 10) <= today &&
      (!r.endDate || r.endDate.toISOString().slice(0, 10) >= today),
  );
  const logs = await db.medicineDoseLog.findMany({
    where: { reminderId: { in: activeToday.map((r) => r.id) }, date: dateOnly(today) },
  });
  const minute = istMinuteOfDay(now);
  const slots: DoseSlot[] = [];
  for (const r of activeToday) {
    for (const time of r.times) {
      const log = logs.find((l) => l.reminderId === r.id && l.slot === time);
      const [h, m] = time.split(":").map(Number) as [number, number];
      const at = h * 60 + m;
      slots.push({
        reminderId: r.id,
        medicineName: r.medicineName,
        dosage: r.dosage,
        instructions: r.instructions,
        time,
        status: log
          ? (log.status as "taken" | "skipped")
          : minute >= at + 180
            ? "missed"
            : minute >= at - 30
              ? "due"
              : "upcoming",
      });
    }
  }
  slots.sort((a, b) => a.time.localeCompare(b.time));

  // Adherence over the last 7 days (taken / scheduled), for reminders that existed.
  const weekStart = istDateString(now, -6);
  const weekLogs = await db.medicineDoseLog.count({
    where: { reminder: { userId }, status: "taken", date: { gte: dateOnly(weekStart) } },
  });
  let scheduled = 0;
  for (let i = -6; i <= 0; i++) {
    const day = istDateString(now, i);
    for (const r of rows) {
      const s = r.startDate.toISOString().slice(0, 10);
      const e = r.endDate?.toISOString().slice(0, 10);
      if (!r.active || s > day || (e && e < day)) continue;
      if (i === 0) {
        scheduled += r.times.filter((t) => {
          const [h, m] = t.split(":").map(Number) as [number, number];
          return h * 60 + m <= minute;
        }).length;
      } else scheduled += r.times.length;
    }
  }
  return {
    reminders,
    today: slots,
    adherence7d: scheduled ? Math.min(100, Math.round((weekLogs / scheduled) * 100)) : null,
  };
}

export async function logDose(
  db: PrismaClient,
  userId: string,
  input: { reminderId: string; slot: string; status: "taken" | "skipped" | "undo" },
  now = new Date(),
) {
  const r = await db.medicineReminder.findFirst({ where: { id: input.reminderId, userId } });
  if (!r || !r.times.includes(input.slot)) throw new AuthorizationError("NOT_FOUND", "Dose not found.", 404);
  const date = dateOnly(istDateString(now));
  const prev = await db.medicineDoseLog.findUnique({
    where: { reminderId_date_slot: { reminderId: r.id, date, slot: input.slot } },
    select: { status: true },
  });
  if (input.status === "undo") {
    await db.medicineDoseLog.deleteMany({ where: { reminderId: r.id, date, slot: input.slot } });
  } else {
    await db.medicineDoseLog.upsert({
      where: { reminderId_date_slot: { reminderId: r.id, date, slot: input.slot } },
      create: { reminderId: r.id, date, slot: input.slot, status: input.status },
      update: { status: input.status },
    });
  }
  // Each dose marked taken uses one from the stock (never below 0); undo puts it back.
  await adjustStockForDose(db, r.id, prev?.status ?? null, input.status === "undo" ? null : input.status);
  return { ok: true as const };
}

export async function updateReminder(
  db: PrismaClient,
  userId: string,
  id: string,
  patch: { active?: boolean; times?: string[]; pillsLeft?: unknown; refillAtPills?: unknown },
) {
  const r = await db.medicineReminder.findFirst({ where: { id, userId } });
  if (!r) throw new AuthorizationError("NOT_FOUND", "Reminder not found.", 404);
  const times = patch.times?.filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  const stock = normaliseStockInput({ pillsLeft: patch.pillsLeft, refillAtPills: patch.refillAtPills });
  const pillsLeft = stock.pillsLeft === undefined ? r.pillsLeft : stock.pillsLeft;
  const refillAtPills = stock.refillAtPills ?? r.refillAtPills;
  const stockChanged = stock.pillsLeft !== undefined || stock.refillAtPills !== undefined;
  await db.medicineReminder.update({
    where: { id },
    data: {
      ...(typeof patch.active === "boolean" ? { active: patch.active } : {}),
      ...(times && times.length ? { times: [...new Set(times)].sort() } : {}),
      ...(stock.pillsLeft !== undefined ? { pillsLeft: stock.pillsLeft } : {}),
      ...(stock.refillAtPills !== undefined ? { refillAtPills: stock.refillAtPills } : {}),
      // Raised above the reorder point again: the next low-stock nudge may go out.
      ...(stockChanged && (pillsLeft == null || pillsLeft > refillAtPills) ? { lowStockNudgedAt: null } : {}),
    },
  });
  return { ok: true as const };
}

export async function deleteReminder(db: PrismaClient, userId: string, id: string) {
  const res = await db.medicineReminder.deleteMany({ where: { id, userId } });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Reminder not found.", 404);
  return { ok: true as const };
}

/**
 * Sweep step: push "time for your medicine" when a dose time has just passed
 * (within 20 minutes), once per slot; and a refill nudge two days before the end.
 */
export async function sendMedicineReminders(
  db: PrismaClient,
  now = new Date(),
): Promise<{ medicinePushes: number; refillNudges: number }> {
  const today = istDateString(now);
  const minute = istMinuteOfDay(now);
  const rows = await db.medicineReminder.findMany({
    where: {
      active: true,
      startDate: { lte: dateOnly(today) },
      OR: [{ endDate: null }, { endDate: { gte: dateOnly(today) } }],
    },
    take: 2000,
  });
  let medicinePushes = 0;
  let refillNudges = 0;
  for (const r of rows) {
    for (const time of r.times) {
      const [h, m] = time.split(":").map(Number) as [number, number];
      const at = h * 60 + m;
      const key = `${today}T${time}`;
      if (minute < at || minute >= at + 20 || r.lastNotifiedSlot === key) continue;
      const taken = await db.medicineDoseLog.findFirst({ where: { reminderId: r.id, date: dateOnly(today), slot: time } });
      await db.medicineReminder.update({ where: { id: r.id }, data: { lastNotifiedSlot: key } });
      if (taken) continue;
      await notifyUser(
        db,
        {
          userId: r.userId,
          kind: "reminder",
          title: `Time for ${r.medicineName}`,
          body: [r.dosage, r.instructions].filter(Boolean).join(" · ") || "Tap to mark it as taken.",
          href: "/patient/medicines",
        },
        { now, inbox: false },
      );
      medicinePushes += 1;
    }
    if (r.endDate && !r.refillNudgedAt) {
      const end = r.endDate.toISOString().slice(0, 10);
      if (end === istDateString(now, 2)) {
        await notifyUser(db, {
          userId: r.userId,
          kind: "reminder",
          title: `${r.medicineName} ends in 2 days`,
          body: "Need a refill or a follow-up? Check with your doctor before the course runs out.",
          href: "/patient/medicines",
        }, { now });
        await db.medicineReminder.update({ where: { id: r.id }, data: { refillNudgedAt: now } });
        refillNudges += 1;
      }
    }
  }
  return { medicinePushes, refillNudges };
}
