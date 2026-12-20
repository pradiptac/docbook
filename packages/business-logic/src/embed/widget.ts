import type { PrismaClient } from "@docbook/database";
import { embedSettingsSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { listAvailableSlots } from "../appointments/service";
import { utcToIstParts } from "../appointments/time";
import { listDoctorBookingContexts } from "../discovery/booking-contexts";
import { parseOrFail } from "../labs/catalogue";

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

import { embedFrameAncestors, normalizeEmbedDomains, type EmbedKind } from "./domains";

export { embedFrameAncestors, embedOriginAllowed, getEmbedDomains, normalizeEmbedDomains, type EmbedKind } from "./domains";

/* ---------------- Owner settings ---------------- */

async function ownerTarget(db: PrismaClient, userId: string, kind: EmbedKind) {
  if (kind === "doctor") {
    const d = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true, slug: true, embedDomains: true, verificationStatus: true } });
    if (!d) fail("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
    return { kind, id: d.id, slug: d.slug, domains: d.embedDomains, approved: d.verificationStatus === "APPROVED" };
  }
  const m = await db.clinicMembership.findFirst({
    where: { userId, role: "OWNER" },
    orderBy: { createdAt: "asc" },
    select: { clinic: { select: { id: true, slug: true, embedDomains: true, verificationStatus: true } } },
  });
  if (!m) fail("CLINIC_NOT_FOUND", "Only the clinic owner can set up the booking widget.", 403);
  return { kind, id: m.clinic.id, slug: m.clinic.slug, domains: m.clinic.embedDomains, approved: m.clinic.verificationStatus === "APPROVED" };
}

function settingsDto(t: Awaited<ReturnType<typeof ownerTarget>>, baseUrl: string) {
  const base = baseUrl.replace(/\/$/, "");
  const attrs = t.kind === "clinic" ? ` data-clinic="${t.slug}"` : ` data-doctor="${t.slug}"`;
  return {
    kind: t.kind,
    slug: t.slug,
    approved: t.approved,
    domains: t.domains,
    frameAncestors: embedFrameAncestors(t.domains),
    previewPath: `/embed/book/${encodeURIComponent(t.slug)}${t.kind === "clinic" ? "?kind=clinic" : ""}`,
    snippet: `<div id="docbook-booking"></div>\n<script async src="${base}/booking-widget.js"${attrs}></script>`,
  };
}

export async function getEmbedSettings(db: PrismaClient, userId: string, kind: EmbedKind, baseUrl: string) {
  return settingsDto(await ownerTarget(db, userId, kind), baseUrl);
}

export async function updateEmbedSettings(db: PrismaClient, userId: string, kind: EmbedKind, raw: unknown, baseUrl: string) {
  const input = parseOrFail(embedSettingsSchema, raw);
  const t = await ownerTarget(db, userId, kind);
  const domains = normalizeEmbedDomains(input.domains);
  if (kind === "doctor") await db.doctorProfile.update({ where: { id: t.id }, data: { embedDomains: domains } });
  else await db.clinic.update({ where: { id: t.id }, data: { embedDomains: domains } });
  await db.auditLog.create({ data: { actorId: userId, action: "embed.domains_updated", entityType: kind, entityId: t.id, metadata: { domains } } });
  return settingsDto({ ...t, domains }, baseUrl);
}

/* ---------------- Widget data ---------------- */

function istDate(d: Date): string {
  const p = utcToIstParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export type EmbedSlotGroup = { date: string; slots: { startsAt: string; href: string }[] };

export type EmbedDoctor = {
  slug: string;
  name: string;
  specialities: string;
  feePaise: number | null;
  place: string | null;
  photo: boolean;
  days: EmbedSlotGroup[];
  bookHref: string;
};

function bookHref(slug: string, params: Record<string, string | null | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  q.set("src", "embed");
  return `/book/${encodeURIComponent(slug)}?${q}`;
}

/** Next open slots for one booking place, grouped by day (compact). */
async function nextSlots(
  db: PrismaClient,
  slug: string,
  ctx: { locationId?: string; associationId?: string },
  opts: { days: number; perDay: number; maxDays: number; ref: string | null },
  now: Date,
): Promise<EmbedSlotGroup[]> {
  const out: EmbedSlotGroup[] = [];
  for (let i = 0; i < opts.days && out.length < opts.maxDays; i++) {
    const date = istDate(new Date(now.getTime() + i * 86_400_000));
    try {
      const a = await listAvailableSlots(db, { doctorSlug: slug, date, ...ctx });
      const slots = a.slots.slice(0, opts.perDay).map((s) => ({
        startsAt: s.startsAt,
        href: bookHref(slug, { startsAt: s.startsAt, date, locationId: ctx.locationId, associationId: ctx.associationId, ref: opts.ref }),
      }));
      if (slots.length) out.push({ date, slots });
    } catch {
      /* no hours that day */
    }
  }
  return out;
}

async function doctorCard(
  db: PrismaClient,
  slug: string,
  opts: { clinicId?: string; ref: string | null; perDay: number; maxDays: number },
  now: Date,
): Promise<EmbedDoctor | null> {
  let ctx;
  try {
    ctx = await listDoctorBookingContexts(db, slug);
  } catch {
    return null;
  }
  const assoc = ctx.associations.find((a) => a.hasSchedule) ?? ctx.associations[0] ?? null;
  const clinicAssoc = opts.clinicId
    ? (await db.clinicDoctorAssociation.findFirst({ where: { doctorProfileId: ctx.doctor.id, clinicId: opts.clinicId, status: "ACTIVE" }, select: { id: true } }))?.id ?? null
    : null;
  const place = clinicAssoc
    ? { associationId: clinicAssoc }
    : ctx.locations[0]
      ? { locationId: ctx.locations[0].id }
      : assoc
        ? { associationId: assoc.id }
        : null;
  const profile = await db.doctorProfile.findUnique({
    where: { slug },
    select: { photoObjectKey: true, specialities: { select: { speciality: { select: { name: true } } } } },
  });
  const placeLabel = clinicAssoc
    ? ctx.associations.find((a) => a.id === clinicAssoc)?.branch.name ?? null
    : ctx.locations[0]
      ? `${ctx.locations[0].name}, ${ctx.locations[0].city}`
      : assoc
        ? `${assoc.clinicName}, ${assoc.branch.city}`
        : null;
  return {
    slug: ctx.doctor.slug,
    name: ctx.doctor.displayName ?? ctx.doctor.slug,
    specialities: profile?.specialities.map((s) => s.speciality.name).join(", ") ?? "",
    feePaise: ctx.doctor.consultationFeePaise,
    place: placeLabel,
    photo: Boolean(profile?.photoObjectKey),
    days: place ? await nextSlots(db, slug, place, { days: 10, perDay: opts.perDay, maxDays: opts.maxDays, ref: opts.ref }, now) : [],
    bookHref: bookHref(ctx.doctor.slug, { ...(place ?? {}), ref: opts.ref }),
  };
}

/**
 * What the widget shows: a doctor's next slots, or a clinic's doctors with
 * theirs. Each slot links to the normal booking page (login and pay-first
 * happen there, in a new tab).
 */
export async function getEmbedWidget(db: PrismaClient, input: { kind: EmbedKind; slug: string; ref?: string | null }, now = new Date()) {
  const ref = input.ref?.trim().toLowerCase().replace(/[^a-z0-9.-]/g, "").slice(0, 253) || null;
  if (input.kind === "clinic") {
    const clinic = await db.clinic.findFirst({
      where: { slug: input.slug, verificationStatus: "APPROVED", isSandbox: false },
      select: { id: true, name: true, slug: true, branches: { where: { isPrimary: true }, select: { city: true }, take: 1 } },
    });
    if (!clinic) fail("NOT_FOUND", "Not found.", 404);
    const assocs = await db.clinicDoctorAssociation.findMany({
      where: { clinicId: clinic.id, status: "ACTIVE", doctor: { verificationStatus: "APPROVED" } },
      select: { doctor: { select: { slug: true } } },
      take: 6,
    });
    const doctors = (
      await Promise.all(assocs.map((a) => doctorCard(db, a.doctor.slug, { clinicId: clinic.id, ref, perDay: 4, maxDays: 2 }, now)))
    ).filter((d): d is EmbedDoctor => d != null);
    return { kind: "clinic" as const, title: clinic.name, city: clinic.branches[0]?.city ?? null, doctors };
  }
  const doctor = await doctorCard(db, input.slug, { ref, perDay: 6, maxDays: 3 }, now);
  if (!doctor) fail("NOT_FOUND", "Not found.", 404);
  return { kind: "doctor" as const, title: doctor.name, city: null, doctors: [doctor] };
}
