import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { processImageUpload } from "../storage/images";
import { getObjectStore } from "../storage/object-store";

/**
 * Public profile images: a doctor's photo and a clinic's logo.
 *
 * Unlike onboarding documents, these can be changed or removed at any time
 * after approval without sending the profile back for review: they are
 * shown to patients but are not credentials. Every change is audited.
 */

export type ProfileImageTarget =
  | { kind: "doctor_photo"; doctorProfileId: string }
  | { kind: "clinic_logo"; clinicId: string };

export type ProfileImageActor = {
  userId: string;
  /** Super admins may change images on suspended profiles too. */
  isAdmin: boolean;
};

export type ProfileImageFile = {
  fileName: string;
  body: Buffer;
};

function extFor(contentType: string): string {
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  return "jpg";
}

function safeBaseName(fileName: string, fallback: string): string {
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || fallback;
}

async function loadTarget(db: PrismaClient, target: ProfileImageTarget) {
  if (target.kind === "doctor_photo") {
    const doctor = await db.doctorProfile.findUnique({
      where: { id: target.doctorProfileId },
      select: { id: true, verificationStatus: true, photoObjectKey: true },
    });
    if (!doctor) {
      throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
    }
    return {
      id: doctor.id,
      status: doctor.verificationStatus,
      currentKey: doctor.photoObjectKey,
    };
  }
  const clinic = await db.clinic.findUnique({
    where: { id: target.clinicId },
    select: { id: true, verificationStatus: true, logoObjectKey: true },
  });
  if (!clinic) {
    throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  }
  return {
    id: clinic.id,
    status: clinic.verificationStatus,
    currentKey: clinic.logoObjectKey,
  };
}

function assertCanEdit(status: string, actor: ProfileImageActor) {
  if (status === "SUSPENDED" && !actor.isAdmin) {
    throw new AuthorizationError(
      "PROFILE_SUSPENDED",
      "This profile is suspended and cannot be edited.",
      403,
    );
  }
}

/** Replace the doctor photo or clinic logo with an uploaded image. */
export async function setProfileImage(
  db: PrismaClient,
  target: ProfileImageTarget,
  actor: ProfileImageActor,
  file: ProfileImageFile,
): Promise<{ objectKey: string; contentType: string }> {
  const current = await loadTarget(db, target);
  assertCanEdit(current.status, actor);

  // Validates magic bytes, strips metadata, resizes, re-encodes.
  const processed = await processImageUpload(file.body, { maxEdge: 1024 });
  const isDoctor = target.kind === "doctor_photo";
  const fileName = `${safeBaseName(file.fileName, isDoctor ? "photo" : "logo")}.${extFor(processed.contentType)}`;

  const store = getObjectStore();
  const stored = await store.put({
    folder: isDoctor ? `doctors/${current.id}` : `clinics/${current.id}`,
    fileName,
    contentType: processed.contentType,
    body: processed.body,
  });

  try {
    await db.$transaction(async (tx) => {
      if (isDoctor) {
        await tx.doctorDocument.deleteMany({
          where: { doctorProfileId: current.id, type: "PROFILE_PHOTO" },
        });
        await tx.doctorDocument.create({
          data: {
            doctorProfileId: current.id,
            type: "PROFILE_PHOTO",
            fileName,
            contentType: stored.contentType,
            sizeBytes: stored.sizeBytes,
            objectKey: stored.objectKey,
            isPrivate: false,
          },
        });
        await tx.doctorProfile.update({
          where: { id: current.id },
          data: { photoObjectKey: stored.objectKey },
        });
      } else {
        await tx.clinicDocument.deleteMany({
          where: { clinicId: current.id, type: "LOGO" },
        });
        await tx.clinicDocument.create({
          data: {
            clinicId: current.id,
            type: "LOGO",
            fileName,
            contentType: stored.contentType,
            sizeBytes: stored.sizeBytes,
            objectKey: stored.objectKey,
            isPrivate: false,
          },
        });
        await tx.clinic.update({
          where: { id: current.id },
          data: { logoObjectKey: stored.objectKey },
        });
      }
      await tx.auditLog.create({
        data: {
          actorId: actor.userId,
          action: isDoctor ? "doctor.photo_updated" : "clinic.logo_updated",
          entityType: isDoctor ? "doctor_profile" : "clinic",
          entityId: current.id,
          metadata: { byAdmin: actor.isAdmin, sizeBytes: stored.sizeBytes },
        },
      });
    });
  } catch (error) {
    await store.delete(stored.objectKey).catch(() => undefined);
    throw error;
  }

  if (current.currentKey && current.currentKey !== stored.objectKey) {
    await store.delete(current.currentKey).catch(() => undefined);
  }
  return { objectKey: stored.objectKey, contentType: stored.contentType };
}

/** Remove the doctor photo or clinic logo (profile falls back to initials). */
export async function removeProfileImage(
  db: PrismaClient,
  target: ProfileImageTarget,
  actor: ProfileImageActor,
): Promise<{ removed: boolean }> {
  const current = await loadTarget(db, target);
  assertCanEdit(current.status, actor);
  if (!current.currentKey) return { removed: false };

  const isDoctor = target.kind === "doctor_photo";
  await db.$transaction(async (tx) => {
    if (isDoctor) {
      await tx.doctorDocument.deleteMany({
        where: { doctorProfileId: current.id, type: "PROFILE_PHOTO" },
      });
      await tx.doctorProfile.update({
        where: { id: current.id },
        data: { photoObjectKey: null },
      });
    } else {
      await tx.clinicDocument.deleteMany({
        where: { clinicId: current.id, type: "LOGO" },
      });
      await tx.clinic.update({
        where: { id: current.id },
        data: { logoObjectKey: null },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: isDoctor ? "doctor.photo_removed" : "clinic.logo_removed",
        entityType: isDoctor ? "doctor_profile" : "clinic",
        entityId: current.id,
        metadata: { byAdmin: actor.isAdmin },
      },
    });
  });
  await getObjectStore()
    .delete(current.currentKey)
    .catch(() => undefined);
  return { removed: true };
}

/** Read the current image bytes for previews (owner or admin). */
export async function readProfileImage(
  db: PrismaClient,
  target: ProfileImageTarget,
): Promise<{ body: Buffer; contentType: string } | null> {
  const current = await loadTarget(db, target);
  if (!current.currentKey) return null;
  const doc =
    target.kind === "doctor_photo"
      ? await db.doctorDocument.findFirst({
          where: { objectKey: current.currentKey },
          select: { contentType: true },
        })
      : await db.clinicDocument.findFirst({
          where: { objectKey: current.currentKey },
          select: { contentType: true },
        });
  const body = await getObjectStore().get(current.currentKey);
  return {
    body,
    contentType:
      doc?.contentType ??
      (target.kind === "doctor_photo" ? "image/jpeg" : "image/png"),
  };
}
