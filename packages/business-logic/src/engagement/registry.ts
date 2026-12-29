import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getMemberClinic, requireOwnedClinic } from "../clinics/service";

/**
 * Clinic patient registry (C2): one row per person across doctors and
 * branches. Duplicates (e.g. a walk-in registered twice) are merged by a
 * link table, so nothing in the original visits is rewritten.
 */

const keyOf = (userId: string, familyId: string | null) => `${userId}:${familyId ?? ""}`;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z\u0900-\u0dff]+/g, " ").trim();

async function clinicFor(db: PrismaClient, userId: string) {
  const clinic = await getMemberClinic(db, userId);
  if (!clinic) throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  return clinic;
}

const scope = (clinicId: string) => ({ OR: [{ clinicBranch: { clinicId } }, { association: { clinicId } }] });

async function loadVisits(db: PrismaClient, clinicId: string) {
  return db.appointment.findMany({
    where: { ...scope(clinicId), status: { in: ["COMPLETED", "NO_SHOW", "PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] } },
    orderBy: { startsAt: "desc" },
    take: 20_000,
    select: {
      id: true,
      startsAt: true,
      status: true,
      patientUserId: true,
      familyMemberId: true,
      patient: { select: { name: true, phone: true } },
      familyMember: { select: { fullName: true, dateOfBirth: true } },
      doctor: { select: { displayName: true, user: { select: { name: true } } } },
      clinicBranch: { select: { name: true } },
    },
  });
}

type Visit = Awaited<ReturnType<typeof loadVisits>>[number];

function group(visits: Visit[], links: Map<string, string>) {
  const people = new Map<
    string,
    {
      key: string;
      name: string;
      phone: string | null;
      dob: string | null;
      visits: number;
      noShows: number;
      upcoming: number;
      lastVisit: string | null;
      firstVisit: string | null;
      doctors: Set<string>;
      branches: Set<string>;
      aliases: Set<string>;
    }
  >();
  for (const v of visits) {
    const raw = keyOf(v.patientUserId, v.familyMemberId);
    const key = links.get(raw) ?? raw;
    let p = people.get(key);
    if (!p) {
      p = {
        key,
        name: v.familyMember?.fullName ?? v.patient.name,
        phone: v.patient.phone,
        dob: v.familyMember?.dateOfBirth?.toISOString().slice(0, 10) ?? null,
        visits: 0,
        noShows: 0,
        upcoming: 0,
        lastVisit: null,
        firstVisit: null,
        doctors: new Set(),
        branches: new Set(),
        aliases: new Set(),
      };
      people.set(key, p);
    }
    if (raw !== key) p.aliases.add(raw);
    if (v.status === "COMPLETED") {
      p.visits += 1;
      const at = v.startsAt.toISOString();
      if (!p.lastVisit || at > p.lastVisit) p.lastVisit = at;
      if (!p.firstVisit || at < p.firstVisit) p.firstVisit = at;
    } else if (v.status === "NO_SHOW") p.noShows += 1;
    else p.upcoming += 1;
    p.doctors.add(v.doctor.displayName?.trim() || v.doctor.user.name);
    if (v.clinicBranch) p.branches.add(v.clinicBranch.name);
  }
  return people;
}

export async function clinicRegistry(
  db: PrismaClient,
  userId: string,
  options: { q?: string; page?: number; pageSize?: number } = {},
) {
  const clinic = await clinicFor(db, userId);
  const [visits, linkRows, ownerRow] = await Promise.all([
    loadVisits(db, clinic.id),
    db.clinicPatientLink.findMany({ where: { clinicId: clinic.id } }),
    db.clinicMembership.findFirst({ where: { clinicId: clinic.id, userId, role: "OWNER" }, select: { id: true } }),
  ]);
  const links = new Map(linkRows.map((l) => [l.aliasKey, l.primaryKey]));
  const people = [...group(visits, links).values()];

  // Possible duplicates: same name and the same phone or date of birth.
  const buckets = new Map<string, typeof people>();
  for (const p of people) {
    const sig = [p.phone ? `${norm(p.name)}|${p.phone.replace(/\D/g, "").slice(-10)}` : null, p.dob ? `${norm(p.name)}|${p.dob}` : null];
    for (const s of sig) {
      if (!s) continue;
      const arr = buckets.get(s) ?? [];
      if (!arr.includes(p)) arr.push(p);
      buckets.set(s, arr);
    }
  }
  const seen = new Set<string>();
  const duplicates: { a: { key: string; name: string; visits: number }; b: { key: string; name: string; visits: number } }[] = [];
  for (const arr of buckets.values()) {
    if (arr.length < 2) continue;
    const sorted = [...arr].sort((x, y) => y.visits - x.visits);
    for (const other of sorted.slice(1)) {
      const id = [sorted[0]!.key, other.key].sort().join("|");
      if (seen.has(id)) continue;
      seen.add(id);
      duplicates.push({
        a: { key: sorted[0]!.key, name: sorted[0]!.name, visits: sorted[0]!.visits },
        b: { key: other.key, name: other.name, visits: other.visits },
      });
    }
  }

  const q = options.q?.trim().toLowerCase();
  let list = people;
  if (q) {
    const digits = q.replace(/\D/g, "");
    list = list.filter((p) => p.name.toLowerCase().includes(q) || (digits.length >= 3 && (p.phone ?? "").replace(/\D/g, "").includes(digits)));
  }
  list.sort((x, y) => (y.lastVisit ?? "").localeCompare(x.lastVisit ?? "") || x.name.localeCompare(y.name));
  const pageSize = options.pageSize ?? 50;
  const page = Math.max(1, Math.round(options.page ?? 1));
  return {
    clinic: { name: clinic.name },
    canMerge: Boolean(ownerRow),
    total: people.length,
    matched: list.length,
    page,
    pages: Math.max(1, Math.ceil(list.length / pageSize)),
    patients: list.slice((page - 1) * pageSize, page * pageSize).map((p) => ({
      key: p.key,
      name: p.name,
      phone: p.phone,
      dob: p.dob,
      visits: p.visits,
      noShows: p.noShows,
      upcoming: p.upcoming,
      lastVisit: p.lastVisit,
      firstVisit: p.firstVisit,
      doctors: [...p.doctors],
      branches: [...p.branches],
      merged: p.aliases.size,
    })),
    duplicates: duplicates.slice(0, 20),
  };
}

export async function registryPatient(db: PrismaClient, userId: string, key: string, take = 200) {
  const clinic = await clinicFor(db, userId);
  const links = await db.clinicPatientLink.findMany({ where: { clinicId: clinic.id } });
  const primary = links.find((l) => l.aliasKey === key)?.primaryKey ?? key;
  const keys = [primary, ...links.filter((l) => l.primaryKey === primary).map((l) => l.aliasKey)];
  const or = keys.map((k) => {
    const [u, f] = k.split(":");
    return { patientUserId: u!, familyMemberId: f ? f : null };
  });
  const visits = await db.appointment.findMany({
    where: { AND: [scope(clinic.id), { OR: or }] },
    orderBy: { startsAt: "desc" },
    take,
    select: {
      id: true,
      startsAt: true,
      status: true,
      tokenNumber: true,
      modality: true,
      patientUserId: true,
      familyMemberId: true,
      patient: { select: { name: true, phone: true, email: true } },
      familyMember: { select: { fullName: true, dateOfBirth: true, relationship: true } },
      doctor: { select: { displayName: true, user: { select: { name: true } } } },
      clinicBranch: { select: { name: true } },
      feedback: { select: { score: true } },
    },
  });
  if (!visits.length) throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  const head = visits.find((v) => keyOf(v.patientUserId, v.familyMemberId) === primary) ?? visits[0]!;
  const dob = head.familyMember?.dateOfBirth ?? null;
  const ahead = new Set(["PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"]);
  const cutoff = Date.now() - 86_400_000;
  return {
    key: primary,
    name: head.familyMember?.fullName ?? head.patient.name,
    phone: head.patient.phone,
    email: head.patient.email,
    bookedBy: head.familyMember ? head.patient.name : null,
    relationship: head.familyMember?.relationship ?? null,
    age: dob ? Math.floor((Date.now() - dob.getTime()) / (365.25 * 86_400_000)) : null,
    dob: dob?.toISOString().slice(0, 10) ?? null,
    aliases: keys
      .filter((k) => k !== primary)
      .map((k) => {
        const v = visits.find((x) => keyOf(x.patientUserId, x.familyMemberId) === k);
        return { key: k, name: v ? (v.familyMember?.fullName ?? v.patient.name) : k };
      }),
    visits: visits.map((v) => ({
      id: v.id,
      at: v.startsAt.toISOString(),
      status: v.status,
      modality: v.modality,
      token: v.tokenNumber,
      doctor: v.doctor.displayName?.trim() || v.doctor.user.name,
      branch: v.clinicBranch?.name ?? null,
      score: v.feedback?.score ?? null,
      upcoming: ahead.has(v.status) && v.startsAt.getTime() >= cutoff,
    })),
  };
}

export async function linkRegistryPatients(db: PrismaClient, userId: string, primaryKey: string, aliasKey: string) {
  const clinic = await requireOwnedClinic(db, userId);
  if (!primaryKey || !aliasKey || primaryKey === aliasKey) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose two different records.", 400);
  }
  const visits = await loadVisits(db, clinic.id);
  const keys = new Set(visits.map((v) => keyOf(v.patientUserId, v.familyMemberId)));
  const existing = await db.clinicPatientLink.findMany({ where: { clinicId: clinic.id } });
  // Always point at the final primary so chains don't form.
  const root = existing.find((l) => l.aliasKey === primaryKey)?.primaryKey ?? primaryKey;
  if (!keys.has(root) || !keys.has(aliasKey)) throw new AuthorizationError("NOT_FOUND", "Patient not found.", 404);
  if (root === aliasKey) throw new AuthorizationError("VALIDATION_ERROR", "These are already the same record.", 400);
  await db.$transaction([
    // Anything that pointed at the alias now points at the root.
    db.clinicPatientLink.updateMany({ where: { clinicId: clinic.id, primaryKey: aliasKey }, data: { primaryKey: root } }),
    db.clinicPatientLink.upsert({
      where: { clinicId_aliasKey: { clinicId: clinic.id, aliasKey } },
      create: { clinicId: clinic.id, primaryKey: root, aliasKey, createdByUserId: userId },
      update: { primaryKey: root },
    }),
  ]);
  return { primaryKey: root };
}

export async function unlinkRegistryPatient(db: PrismaClient, userId: string, aliasKey: string) {
  const clinic = await requireOwnedClinic(db, userId);
  const res = await db.clinicPatientLink.deleteMany({ where: { clinicId: clinic.id, aliasKey } });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Link not found.", 404);
  return { ok: true as const };
}
