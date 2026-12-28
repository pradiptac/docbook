import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { recordStoreForKey, recordStoreForUpload } from "../storage/record-store";
import { dateOnly, istDateString } from "./dates";

export const RECORD_MAX_BYTES = 10 * 1024 * 1024;
export const RECORD_QUOTA_BYTES = 200 * 1024 * 1024;
export const RECORD_KINDS = ["lab_report", "scan", "prescription", "bill", "discharge", "other"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** Magic-byte check: PDF, JPEG, PNG or WebP only. */
export function sniffRecordMime(body: Buffer): "application/pdf" | "image/jpeg" | "image/png" | "image/webp" {
  if (body.byteLength >= 4 && body.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (body.byteLength >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff) return "image/jpeg";
  if (body.byteLength >= 8 && body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (
    body.byteLength >= 12 &&
    body.subarray(0, 4).toString("latin1") === "RIFF" &&
    body.subarray(8, 12).toString("latin1") === "WEBP"
  )
    return "image/webp";
  throw new AuthorizationError("INVALID_FILE_TYPE", "Upload a PDF, JPG, PNG or WebP file.", 400);
}

async function assertFamilyMember(db: PrismaClient, userId: string, familyMemberId?: string | null) {
  if (!familyMemberId) return null;
  const m = await db.patientFamilyMember.findFirst({
    where: { id: familyMemberId, patientProfile: { userId } },
    select: { id: true },
  });
  if (!m) throw new AuthorizationError("NOT_FOUND", "Family member not found.", 404);
  return m.id;
}

export async function recordStorageUsed(db: PrismaClient, userId: string): Promise<number> {
  const agg = await db.healthRecord.aggregate({ where: { ownerUserId: userId }, _sum: { sizeBytes: true } });
  return agg._sum.sizeBytes ?? 0;
}

export type HealthRecordDto = {
  id: string;
  kind: string;
  title: string;
  recordDate: string;
  contentType: string;
  sizeBytes: number;
  source: string;
  sharedWithDoctors: boolean;
  familyMemberId: string | null;
  url: string;
};

function toDto(r: {
  id: string;
  kind: string;
  title: string;
  recordDate: Date;
  contentType: string;
  sizeBytes: number;
  source: string;
  sharedWithDoctors: boolean;
  familyMemberId: string | null;
}): HealthRecordDto {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    recordDate: r.recordDate.toISOString().slice(0, 10),
    contentType: r.contentType,
    sizeBytes: r.sizeBytes,
    source: r.source,
    sharedWithDoctors: r.sharedWithDoctors,
    familyMemberId: r.familyMemberId,
    url: `/api/v1/me/health-records/${r.id}`,
  };
}

/** Store a file for the user (patient upload, or `source: clinic` for lab results). */
export async function addHealthRecord(
  db: PrismaClient,
  ownerUserId: string,
  input: {
    body: Buffer;
    fileName: string;
    title?: string | null;
    kind?: string | null;
    recordDate?: string | null;
    familyMemberId?: string | null;
    source?: "patient" | "clinic";
    sourceClinicId?: string | null;
  },
): Promise<HealthRecordDto> {
  if (input.body.byteLength > RECORD_MAX_BYTES) {
    throw new AuthorizationError("FILE_TOO_LARGE", "Files can be up to 10 MB.", 413);
  }
  const contentType = sniffRecordMime(input.body);
  const used = await recordStorageUsed(db, ownerUserId);
  if (used + input.body.byteLength > RECORD_QUOTA_BYTES) {
    throw new AuthorizationError(
      "QUOTA_EXCEEDED",
      "Your health record is full (200 MB). Delete older files to add more.",
      413,
    );
  }
  const familyMemberId =
    input.source === "clinic" ? input.familyMemberId ?? null : await assertFamilyMember(db, ownerUserId, input.familyMemberId);
  const kind = RECORD_KINDS.includes(input.kind as RecordKind) ? (input.kind as RecordKind) : "other";
  const recordDate = input.recordDate && /^\d{4}-\d{2}-\d{2}$/.test(input.recordDate) ? input.recordDate : istDateString();
  const { store, folder } = await recordStoreForUpload(db, kind);
  const stored = await store.put({
    folder: `${folder}/${ownerUserId}`,
    fileName: input.fileName.slice(-80) || "record",
    contentType,
    body: input.body,
  });
  const row = await db.healthRecord.create({
    data: {
      ownerUserId,
      familyMemberId,
      kind,
      title: (input.title?.trim() || input.fileName.replace(/\.[a-z0-9]+$/i, "")).slice(0, 120) || "Health record",
      recordDate: dateOnly(recordDate),
      objectKey: stored.objectKey,
      contentType,
      sizeBytes: stored.sizeBytes,
      source: input.source ?? "patient",
      sourceClinicId: input.sourceClinicId ?? null,
    },
  });
  return toDto(row);
}

export async function listHealthRecords(
  db: PrismaClient,
  userId: string,
  options: { familyMemberId?: string | null } = {},
) {
  const where =
    options.familyMemberId === undefined
      ? { ownerUserId: userId }
      : { ownerUserId: userId, familyMemberId: options.familyMemberId };
  const rows = await db.healthRecord.findMany({ where, orderBy: [{ recordDate: "desc" }, { createdAt: "desc" }], take: 300 });
  return {
    records: rows.map(toDto),
    usedBytes: await recordStorageUsed(db, userId),
    quotaBytes: RECORD_QUOTA_BYTES,
  };
}

/**
 * File access: the owner, or a doctor who has (had) a visit with the owner
 * when the record is shared with doctors, or whom the patient sent this record
 * for a second opinion, a report question or travel care.
 */
export async function readHealthRecordFile(
  db: PrismaClient,
  viewerUserId: string,
  recordId: string,
  /** `impersonated`: an admin is signed in as the viewer, so travel care sharing does not apply. */
  options: { impersonated?: boolean } = {},
): Promise<{ body: Buffer; contentType: string; title: string }> {
  const row = await db.healthRecord.findUnique({ where: { id: recordId } });
  if (!row) throw new AuthorizationError("NOT_FOUND", "Record not found.", 404);
  let viaTourism = false;
  if (row.ownerUserId !== viewerUserId) {
    const allowed =
      row.sharedWithDoctors &&
      (await db.appointment.findFirst({
        where: {
          patientUserId: row.ownerUserId,
          doctor: { userId: viewerUserId },
          // Holds, cancelled and expired visits never open the patient's files.
          status: { in: ["CONFIRMED", "PENDING_CONFIRMATION", "CHECKED_IN", "IN_CONSULTATION", "COMPLETED", "NO_SHOW"] },
        },
        select: { id: true },
      }));
    // Or shared with this doctor for a second opinion.
    const viaOpinion =
      !allowed && (await (await import("../opinions/service")).opinionSharesRecord(db, viewerUserId, row.ownerUserId, row.id));
    // Or sent to this doctor with "Ask my doctor about this report" (even when not shared with all doctors).
    const viaReview = !allowed && !viaOpinion && (await (await import("./report-reviews")).reviewSharesRecord(db, viewerUserId, row.id));
    // Last, and only when nothing above applies: a live travel care consent that lists this record.
    viaTourism =
      !allowed &&
      !viaOpinion &&
      !viaReview &&
      !options.impersonated &&
      (await (await import("../tourism/record-access")).tourismSharesRecord(db, viewerUserId, row.id));
    if (!allowed && !viaOpinion && !viaReview && !viaTourism) throw new AuthorizationError("NOT_FOUND", "Record not found.", 404);
  }
  const body = await (await recordStoreForKey(db, row.objectKey)).get(row.objectKey);
  // Checked again and written down before the file leaves; without that, no file.
  if (viaTourism && !(await (await import("../tourism/record-access")).logTourismOpening(db, viewerUserId, row.id))) {
    throw new AuthorizationError("NOT_FOUND", "Record not found.", 404);
  }
  return { body, contentType: row.contentType, title: row.title };
}

export async function updateHealthRecord(
  db: PrismaClient,
  userId: string,
  id: string,
  patch: { title?: string; kind?: string; sharedWithDoctors?: boolean },
): Promise<HealthRecordDto> {
  const row = await db.healthRecord.findFirst({ where: { id, ownerUserId: userId } });
  if (!row) throw new AuthorizationError("NOT_FOUND", "Record not found.", 404);
  const updated = await db.healthRecord.update({
    where: { id },
    data: {
      ...(patch.title?.trim() ? { title: patch.title.trim().slice(0, 120) } : {}),
      ...(RECORD_KINDS.includes(patch.kind as RecordKind) ? { kind: patch.kind } : {}),
      ...(typeof patch.sharedWithDoctors === "boolean" ? { sharedWithDoctors: patch.sharedWithDoctors } : {}),
    },
  });
  return toDto(updated);
}

export async function deleteHealthRecord(db: PrismaClient, userId: string, id: string) {
  const row = await db.healthRecord.findFirst({ where: { id, ownerUserId: userId } });
  if (!row) throw new AuthorizationError("NOT_FOUND", "Record not found.", 404);
  await db.healthRecord.delete({ where: { id } });
  await recordStoreForKey(db, row.objectKey)
    .then((store) => store.delete(row.objectKey))
    .catch(() => undefined);
  await db.labOrder.updateMany({ where: { resultRecordId: id }, data: { resultRecordId: null } });
  return { ok: true as const };
}

/* ---------------- Vitals ---------------- */

export const VITAL_TYPES = {
  bp: { label: "Blood pressure", unit: "mmHg", min: 40, max: 260 },
  sugar: { label: "Blood sugar", unit: "mg/dL", min: 20, max: 700 },
  weight: { label: "Weight", unit: "kg", min: 1, max: 350 },
  pulse: { label: "Pulse", unit: "bpm", min: 20, max: 250 },
  temp: { label: "Temperature", unit: "°F", min: 90, max: 110 },
  spo2: { label: "Oxygen (SpO2)", unit: "%", min: 50, max: 100 },
} as const;
export type VitalType = keyof typeof VITAL_TYPES;

export type VitalDto = {
  id: string;
  type: VitalType;
  value: number;
  value2: number | null;
  context: string | null;
  note: string | null;
  takenAt: string;
  familyMemberId: string | null;
  /** Who took it when the care team did ("Dr Rao", "City Clinic desk"); null when the patient logged it. */
  recordedBy: string | null;
};

export async function addVital(
  db: PrismaClient,
  userId: string,
  input: {
    type: string;
    value: number;
    value2?: number | null;
    context?: string | null;
    note?: string | null;
    takenAt?: string | null;
    familyMemberId?: string | null;
  },
): Promise<VitalDto> {
  const spec = VITAL_TYPES[input.type as VitalType];
  if (!spec) throw new AuthorizationError("VALIDATION_ERROR", "Unknown vital.", 400);
  const v = Number(input.value);
  if (!Number.isFinite(v) || v < spec.min || v > spec.max) {
    throw new AuthorizationError("VALIDATION_ERROR", `${spec.label} looks out of range.`, 400);
  }
  let v2: number | null = null;
  if (input.type === "bp") {
    v2 = Number(input.value2);
    if (!Number.isFinite(v2) || v2 < 20 || v2 > 180 || v2 >= v) {
      throw new AuthorizationError("VALIDATION_ERROR", "Enter both numbers, e.g. 120 / 80.", 400);
    }
  }
  const familyMemberId = await assertFamilyMember(db, userId, input.familyMemberId);
  const takenAt = input.takenAt ? new Date(input.takenAt) : new Date();
  if (takenAt.getTime() > Date.now() + 5 * 60_000) {
    throw new AuthorizationError("VALIDATION_ERROR", "The time can't be in the future.", 400);
  }
  const row = await db.vitalReading.create({
    data: {
      ownerUserId: userId,
      familyMemberId,
      type: input.type,
      value: v,
      value2: v2,
      context: input.type === "sugar" && ["fasting", "after_meal", "random"].includes(String(input.context)) ? String(input.context) : null,
      note: input.note?.trim().slice(0, 200) || null,
      takenAt: Number.isNaN(takenAt.getTime()) ? new Date() : takenAt,
    },
  });
  return toVital(row);
}

function toVital(r: {
  id: string;
  type: string;
  value: number;
  value2: number | null;
  context: string | null;
  note: string | null;
  takenAt: Date;
  familyMemberId: string | null;
  recordedByName?: string | null;
  recordedByUserId?: string | null;
}): VitalDto {
  return {
    id: r.id,
    type: r.type as VitalType,
    value: r.value,
    value2: r.value2,
    context: r.context,
    note: r.note,
    takenAt: r.takenAt.toISOString(),
    familyMemberId: r.familyMemberId,
    recordedBy: r.recordedByUserId ? (r.recordedByName ?? "Care team") : null,
  };
}

export async function listVitals(
  db: PrismaClient,
  userId: string,
  options: { familyMemberId?: string | null; limitPerType?: number } = {},
): Promise<VitalDto[]> {
  const rows = await db.vitalReading.findMany({
    where: {
      ownerUserId: userId,
      ...(options.familyMemberId === undefined ? {} : { familyMemberId: options.familyMemberId }),
    },
    orderBy: { takenAt: "desc" },
    take: 600,
  });
  const per = options.limitPerType ?? 60;
  const counts = new Map<string, number>();
  return rows
    .filter((r) => {
      const n = counts.get(r.type) ?? 0;
      counts.set(r.type, n + 1);
      return n < per;
    })
    .map(toVital);
}

export async function deleteVital(db: PrismaClient, userId: string, id: string) {
  // Readings the care team took stay on the record; patients delete only their own.
  const res = await db.vitalReading.deleteMany({ where: { id, ownerUserId: userId, recordedByUserId: null } });
  if (!res.count) throw new AuthorizationError("NOT_FOUND", "Reading not found.", 404);
  return { ok: true as const };
}

/* ---------------- Timeline ---------------- */

export type TimelineItem = {
  id: string;
  at: string;
  type: "visit" | "prescription" | "record" | "lab";
  title: string;
  subtitle: string | null;
  href: string | null;
  familyMemberId: string | null;
};

/** Visits, prescriptions and files in one list, newest first. */
export async function healthTimeline(
  db: PrismaClient,
  userId: string,
  options: { familyMemberId?: string | null } = {},
): Promise<TimelineItem[]> {
  const fm = options.familyMemberId;
  const apptWhere = {
    patientUserId: userId,
    status: "COMPLETED" as const,
    ...(fm === undefined ? {} : { familyMemberId: fm }),
  };
  const [visits, records] = await Promise.all([
    db.appointment.findMany({
      where: apptWhere,
      orderBy: { startsAt: "desc" },
      take: 100,
      select: {
        id: true,
        startsAt: true,
        source: true,
        familyMemberId: true,
        doctor: { select: { displayName: true, slug: true, user: { select: { name: true } } } },
        visitNote: { select: { assessment: true, chiefComplaint: true } },
        prescription: { select: { id: true, _count: { select: { items: true } } } },
        clinicBranch: { select: { name: true } },
        practiceLocation: { select: { name: true } },
      },
    }),
    db.healthRecord.findMany({
      where: { ownerUserId: userId, ...(fm === undefined ? {} : { familyMemberId: fm }) },
      orderBy: { recordDate: "desc" },
      take: 200,
    }),
  ]);
  const items: TimelineItem[] = [];
  for (const v of visits) {
    const doctor = v.doctor.displayName?.trim() || v.doctor.user.name;
    items.push({
      id: `visit-${v.id}`,
      at: v.startsAt.toISOString(),
      type: "visit",
      title: v.source === "INSTANT" ? `Online consult with ${doctor}` : `Visit with ${doctor}`,
      subtitle:
        v.visitNote?.assessment?.trim() ||
        v.visitNote?.chiefComplaint?.trim() ||
        v.clinicBranch?.name ||
        v.practiceLocation?.name ||
        null,
      href: `/patient/visit/${v.id}`,
      familyMemberId: v.familyMemberId,
    });
    if (v.prescription) {
      items.push({
        id: `rx-${v.prescription.id}`,
        at: new Date(v.startsAt.getTime() + 1000).toISOString(),
        type: "prescription",
        title: `Prescription from ${doctor}`,
        subtitle: `${v.prescription._count.items} medicine${v.prescription._count.items === 1 ? "" : "s"}`,
        href: "/patient/prescriptions",
        familyMemberId: v.familyMemberId,
      });
    }
  }
  for (const r of records) {
    items.push({
      id: `rec-${r.id}`,
      at: new Date(`${r.recordDate.toISOString().slice(0, 10)}T06:30:00Z`).toISOString(),
      type: r.source === "clinic" ? "lab" : "record",
      title: r.title,
      subtitle: r.source === "clinic" ? "Lab result from your clinic" : r.kind.replace("_", " "),
      href: `/api/v1/me/health-records/${r.id}`,
      familyMemberId: r.familyMemberId,
    });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}
