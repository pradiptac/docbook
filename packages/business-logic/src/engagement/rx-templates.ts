import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

export type RxLine = {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string | null;
  genericName?: string | null;
  form?: string | null;
  route?: string | null;
  timing?: string | null;
  quantity?: string | null;
};

/** Optional structured fields of a prescription line, trimmed (null when empty). */
export function rxExtras(i: Record<string, unknown>) {
  const t = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n) || null;
  return {
    genericName: t(i.genericName, 120),
    form: t(i.form, 40),
    route: t(i.route, 40),
    timing: t(i.timing, 60),
    quantity: t(i.quantity, 40),
  };
}

async function doctorId(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return d.id;
}

function cleanLines(items: unknown): RxLine[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((i) => i as Record<string, unknown>)
    .map((i) => ({
      medicineName: String(i.medicineName ?? "").trim().slice(0, 120),
      dosage: String(i.dosage ?? "").trim().slice(0, 60),
      frequency: String(i.frequency ?? "").trim().slice(0, 60),
      duration: String(i.duration ?? "").trim().slice(0, 60),
      instructions: String(i.instructions ?? "").trim().slice(0, 200) || null,
      ...rxExtras(i),
    }))
    .filter((i) => i.medicineName)
    .slice(0, 30);
}

export async function listRxTemplates(db: PrismaClient, userId: string) {
  const id = await doctorId(db, userId);
  const rows = await db.rxTemplate.findMany({ where: { doctorProfileId: id }, orderBy: { name: "asc" } });
  return rows.map((r) => ({ id: r.id, name: r.name, notes: r.notes, items: cleanLines(r.itemsJson) }));
}

export async function saveRxTemplate(
  db: PrismaClient,
  userId: string,
  input: { id?: string; name: string; items: unknown; notes?: string | null },
) {
  const id = await doctorId(db, userId);
  const name = input.name?.trim().slice(0, 80);
  const items = cleanLines(input.items);
  if (!name) throw new AuthorizationError("VALIDATION_ERROR", "Name the template.", 400);
  if (!items.length) throw new AuthorizationError("VALIDATION_ERROR", "Add at least one medicine.", 400);
  const data = { name, itemsJson: items as unknown as Prisma.InputJsonValue, notes: input.notes?.trim().slice(0, 600) || null };
  if (input.id) {
    const existing = await db.rxTemplate.findFirst({ where: { id: input.id, doctorProfileId: id } });
    if (!existing) throw new AuthorizationError("NOT_FOUND", "Template not found.", 404);
    const r = await db.rxTemplate.update({ where: { id: input.id }, data });
    return { id: r.id, name: r.name, notes: r.notes, items };
  }
  const count = await db.rxTemplate.count({ where: { doctorProfileId: id } });
  if (count >= 50) throw new AuthorizationError("LIMIT", "Up to 50 templates.", 400);
  const r = await db.rxTemplate.create({ data: { doctorProfileId: id, ...data } });
  return { id: r.id, name: r.name, notes: r.notes, items };
}

export async function deleteRxTemplate(db: PrismaClient, userId: string, templateId: string) {
  const id = await doctorId(db, userId);
  const res = await db.rxTemplate.deleteMany({ where: { id: templateId, doctorProfileId: id } });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Template not found.", 404);
  return { ok: true as const };
}

/** The doctor's most prescribed medicines (with their usual dose), for one-tap adding. */
export async function favouriteMedicines(db: PrismaClient, userId: string, limit = 16): Promise<RxLine[]> {
  const id = await doctorId(db, userId);
  const rows = await db.prescriptionItem.findMany({
    where: { prescription: { doctorProfileId: id } },
    orderBy: { prescription: { createdAt: "desc" } },
    take: 800,
    select: {
      medicineName: true,
      dosage: true,
      frequency: true,
      duration: true,
      instructions: true,
      genericName: true,
      form: true,
      route: true,
      timing: true,
      quantity: true,
    },
  });
  const byName = new Map<string, { n: number; line: RxLine }>();
  for (const r of rows) {
    const key = r.medicineName.trim().toLowerCase();
    const cur = byName.get(key);
    if (cur) cur.n += 1;
    else byName.set(key, { n: 1, line: { ...r, instructions: r.instructions ?? null } });
  }
  return [...byName.values()].sort((a, b) => b.n - a.n).slice(0, limit).map((v) => v.line);
}

export const COMMON_ADVICE = [
  "Drink plenty of water",
  "Take medicines after food",
  "Avoid oily and spicy food",
  "Rest for 2–3 days",
  "Walk 30 minutes daily",
  "Steam inhalation twice a day",
  "Warm salt-water gargles",
  "Check blood sugar fasting and after meals",
  "Monitor BP daily and note readings",
  "Come back sooner if fever persists beyond 3 days",
];
