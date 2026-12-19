import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getMemberClinic, requireOwnedClinic } from "../clinics/service";
import { istDateString } from "./dates";

const DAY = 86_400_000;
const isoDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
const asDate = (d: string) => new Date(`${d}T00:00:00Z`);
const addDays = (d: string, n: number) => new Date(asDate(d).getTime() + n * DAY).toISOString().slice(0, 10);

/** Monday of the week containing `day` (YYYY-MM-DD). */
export function weekStartOf(day: string): string {
  const dow = asDate(day).getUTCDay(); // 0 = Sunday
  return addDays(day, dow === 0 ? -6 : 1 - dow);
}

async function clinicData(db: PrismaClient, clinicId: string) {
  const [members, branches, counters] = await Promise.all([
    db.clinicMembership.findMany({
      where: { clinicId },
      select: { userId: true, role: true, user: { select: { name: true } } },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    }),
    db.clinicBranch.findMany({ where: { clinicId, isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.opdCounter.findMany({ where: { clinicId, active: true }, select: { id: true, name: true, branchId: true }, orderBy: { name: "asc" } }),
  ]);
  return {
    staff: members.map((m) => ({ userId: m.userId, name: m.user.name, role: m.role })),
    branches,
    counters,
  };
}

export async function rosterWeek(db: PrismaClient, userId: string, weekOf?: string, now = new Date()) {
  const clinic = await getMemberClinic(db, userId);
  if (!clinic) throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  const start = weekStartOf(weekOf && isoDay(weekOf) ? weekOf : istDateString(now));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const [data, shifts, ownerRow] = await Promise.all([
    clinicData(db, clinic.id),
    db.staffShift.findMany({
      where: { clinicId: clinic.id, date: { gte: asDate(days[0]!), lte: asDate(days[6]!) } },
      orderBy: [{ date: "asc" }, { startMin: "asc" }],
    }),
    db.clinicMembership.findFirst({ where: { clinicId: clinic.id, userId, role: "OWNER" }, select: { id: true } }),
  ]);
  return {
    clinic: { name: clinic.name },
    canEdit: Boolean(ownerRow),
    weekStart: start,
    prevWeek: addDays(start, -7),
    nextWeek: addDays(start, 7),
    today: istDateString(now),
    days,
    ...data,
    shifts: shifts.map((s) => ({
      id: s.id,
      userId: s.userId,
      date: s.date.toISOString().slice(0, 10),
      startMin: s.startMin,
      endMin: s.endMin,
      branchId: s.branchId,
      counterId: s.counterId,
      note: s.note,
    })),
  };
}

export type ShiftInput = {
  id?: string | null;
  staffUserId: string;
  date: string;
  startMin: number;
  endMin: number;
  branchId?: string | null;
  counterId?: string | null;
  note?: string | null;
};

export async function saveShift(db: PrismaClient, userId: string, input: ShiftInput) {
  const clinic = await requireOwnedClinic(db, userId);
  if (!isoDay(input.date)) throw new AuthorizationError("VALIDATION_ERROR", "Choose a date.", 400);
  const startMin = Math.round(Number(input.startMin));
  const endMin = Math.round(Number(input.endMin));
  if (!(startMin >= 0 && endMin <= 24 * 60 && endMin > startMin)) {
    throw new AuthorizationError("VALIDATION_ERROR", "The shift must end after it starts.", 400);
  }
  const data = await clinicData(db, clinic.id);
  if (!data.staff.some((s) => s.userId === input.staffUserId)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose someone from your team.", 400);
  }
  const branchId = input.branchId || null;
  const counterId = input.counterId || null;
  if (branchId && !data.branches.some((b) => b.id === branchId)) throw new AuthorizationError("VALIDATION_ERROR", "Unknown branch.", 400);
  if (counterId && !data.counters.some((c) => c.id === counterId)) throw new AuthorizationError("VALIDATION_ERROR", "Unknown counter.", 400);
  const overlap = await db.staffShift.findFirst({
    where: {
      clinicId: clinic.id,
      userId: input.staffUserId,
      date: asDate(input.date),
      startMin: { lt: endMin },
      endMin: { gt: startMin },
      ...(input.id ? { NOT: { id: input.id } } : {}),
    },
  });
  if (overlap) throw new AuthorizationError("CONFLICT", "This person already has a shift at that time.", 409);
  const row = {
    userId: input.staffUserId,
    date: asDate(input.date),
    startMin,
    endMin,
    branchId,
    counterId,
    note: input.note?.trim().slice(0, 120) || null,
  };
  if (input.id) {
    const res = await db.staffShift.updateMany({ where: { id: input.id, clinicId: clinic.id }, data: row });
    if (!res.count) throw new AuthorizationError("NOT_FOUND", "Shift not found.", 404);
    return { id: input.id };
  }
  const created = await db.staffShift.create({ data: { clinicId: clinic.id, ...row } });
  return { id: created.id };
}

export async function deleteShift(db: PrismaClient, userId: string, id: string) {
  const clinic = await requireOwnedClinic(db, userId);
  const res = await db.staffShift.deleteMany({ where: { id, clinicId: clinic.id } });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Shift not found.", 404);
  return { ok: true as const };
}

/** Copy last week's shifts into this week, skipping any that would clash. */
export async function copyPreviousWeek(db: PrismaClient, userId: string, weekStart: string) {
  const clinic = await requireOwnedClinic(db, userId);
  if (!isoDay(weekStart)) throw new AuthorizationError("VALIDATION_ERROR", "Choose a week.", 400);
  const start = weekStartOf(weekStart);
  const prev = await db.staffShift.findMany({
    where: { clinicId: clinic.id, date: { gte: asDate(addDays(start, -7)), lte: asDate(addDays(start, -1)) } },
  });
  const existing = await db.staffShift.findMany({
    where: { clinicId: clinic.id, date: { gte: asDate(start), lte: asDate(addDays(start, 6)) } },
  });
  let copied = 0;
  for (const s of prev) {
    const date = new Date(s.date.getTime() + 7 * DAY);
    const clash = existing.some(
      (e) => e.userId === s.userId && e.date.getTime() === date.getTime() && e.startMin < s.endMin && e.endMin > s.startMin,
    );
    if (clash) continue;
    await db.staffShift.create({
      data: {
        clinicId: clinic.id,
        userId: s.userId,
        date,
        startMin: s.startMin,
        endMin: s.endMin,
        branchId: s.branchId,
        counterId: s.counterId,
        note: s.note,
      },
    });
    copied += 1;
  }
  return { copied };
}

/** Who is working today, for the front desk. */
export async function onDutyToday(db: PrismaClient, clinicId: string, now = new Date()) {
  const today = istDateString(now);
  const shifts = await db.staffShift.findMany({
    where: { clinicId, date: asDate(today) },
    orderBy: { startMin: "asc" },
  });
  if (!shifts.length) return [];
  const [users, branches, counters] = await Promise.all([
    db.user.findMany({ where: { id: { in: [...new Set(shifts.map((s) => s.userId))] } }, select: { id: true, name: true } }),
    db.clinicBranch.findMany({ where: { clinicId }, select: { id: true, name: true } }),
    db.opdCounter.findMany({ where: { clinicId }, select: { id: true, name: true } }),
  ]);
  const istMin = Math.floor(((now.getTime() + 5.5 * 3600_000) % DAY) / 60_000);
  return shifts.map((s) => ({
    id: s.id,
    name: users.find((u) => u.id === s.userId)?.name ?? "—",
    startMin: s.startMin,
    endMin: s.endMin,
    branch: branches.find((b) => b.id === s.branchId)?.name ?? null,
    counter: counters.find((c) => c.id === s.counterId)?.name ?? null,
    now: istMin >= s.startMin && istMin < s.endMin,
  }));
}
