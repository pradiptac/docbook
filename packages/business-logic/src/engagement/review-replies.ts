import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "./inbox";

export type ProviderReviewDto = {
  id: string;
  kind: "doctor" | "clinic";
  rating: number;
  comment: string | null;
  patientName: string;
  createdAt: string;
  hidden: boolean;
  replyText: string | null;
  repliedAt: string | null;
};

function firstName(name: string) {
  const n = name.trim().split(/\s+/)[0] ?? "";
  return n ? `${n.charAt(0).toUpperCase()}${n.slice(1)}` : "Patient";
}

/** Reviews of the signed-in doctor, or of the clinic they own (kind=clinic). */
export async function listOwnReviews(
  db: PrismaClient,
  userId: string,
  kind: "doctor" | "clinic",
  take = 200,
): Promise<{ averageRating: number | null; count: number; unanswered: number; items: ProviderReviewDto[] }> {
  if (kind === "doctor") {
    const doctor = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!doctor) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
    const rows = await db.doctorReview.findMany({
      where: { doctorProfileId: doctor.id },
      orderBy: { createdAt: "desc" },
      take,
      include: { patient: { select: { name: true } } },
    });
    return summarise(rows.map((r) => toDto("doctor", r)));
  }
  const clinic = await db.clinic.findFirst({
    where: { memberships: { some: { userId, role: "OWNER" } } },
    select: { id: true },
  });
  if (!clinic) throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  const rows = await db.clinicReview.findMany({
    where: { clinicId: clinic.id },
    orderBy: { createdAt: "desc" },
    take,
    include: { patient: { select: { name: true } } },
  });
  return summarise(rows.map((r) => toDto("clinic", r)));
}

function toDto(
  kind: "doctor" | "clinic",
  r: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: Date;
    hidden: boolean;
    replyText: string | null;
    repliedAt: Date | null;
    patient: { name: string };
  },
): ProviderReviewDto {
  return {
    id: r.id,
    kind,
    rating: r.rating,
    comment: r.comment,
    patientName: firstName(r.patient.name),
    createdAt: r.createdAt.toISOString(),
    hidden: r.hidden,
    replyText: r.replyText,
    repliedAt: r.repliedAt?.toISOString() ?? null,
  };
}

function summarise(items: ProviderReviewDto[]) {
  const visible = items.filter((i) => !i.hidden);
  const avg = visible.length
    ? visible.reduce((s, i) => s + i.rating, 0) / visible.length
    : null;
  return {
    averageRating: avg,
    count: visible.length,
    unanswered: visible.filter((i) => !i.replyText).length,
    items,
  };
}

/** Post, edit or (with empty text) remove a public reply. Patient gets an inbox item on first reply. */
export async function replyToReview(
  db: PrismaClient,
  userId: string,
  input: { kind: "doctor" | "clinic"; reviewId: string; text: string },
): Promise<ProviderReviewDto> {
  const text = input.text.trim().slice(0, 1000);
  if (input.kind === "doctor") {
    const review = await db.doctorReview.findFirst({
      where: { id: input.reviewId, doctor: { userId } },
      include: { patient: { select: { name: true } }, doctor: { select: { slug: true, displayName: true } } },
    });
    if (!review) throw new AuthorizationError("NOT_FOUND", "Review not found.", 404);
    const updated = await db.doctorReview.update({
      where: { id: review.id },
      data: { replyText: text || null, repliedAt: text ? new Date() : null },
      include: { patient: { select: { name: true } } },
    });
    if (text && !review.replyText) {
      await notifyUser(db, {
        userId: review.patientUserId,
        kind: "review",
        title: `${review.doctor.displayName ?? "Your doctor"} replied to your review`,
        body: text.slice(0, 140),
        href: `/doctor/${review.doctor.slug}#reviews`,
      });
    }
    return toDto("doctor", updated);
  }
  const review = await db.clinicReview.findFirst({
    where: {
      id: input.reviewId,
      clinic: { memberships: { some: { userId, role: "OWNER" } } },
    },
    include: { clinic: { select: { slug: true, name: true } } },
  });
  if (!review) throw new AuthorizationError("NOT_FOUND", "Review not found.", 404);
  const updated = await db.clinicReview.update({
    where: { id: review.id },
    data: { replyText: text || null, repliedAt: text ? new Date() : null },
    include: { patient: { select: { name: true } } },
  });
  if (text && !review.replyText) {
    await notifyUser(db, {
      userId: review.patientUserId,
      kind: "review",
      title: `${review.clinic.name} replied to your review`,
      body: text.slice(0, 140),
      href: `/clinic/${review.clinic.slug}#reviews`,
    });
  }
  return toDto("clinic", updated);
}
