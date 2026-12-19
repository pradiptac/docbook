import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { appointmentInclude, type AppointmentWithRelations } from "../appointments/service";
import { getVideoRoomProvider } from "./provider";

async function assertCanJoinVideo(
  db: PrismaClient,
  actorUserId: string,
  appointment: {
    patientUserId: string;
    doctorProfileId: string;
    clinicBranchId: string | null;
  },
) {
  if (appointment.patientUserId === actorUserId) return;

  const doctor = await db.doctorProfile.findUnique({
    where: { id: appointment.doctorProfileId },
    select: { userId: true },
  });
  if (doctor?.userId === actorUserId) return;

  if (appointment.clinicBranchId) {
    const branch = await db.clinicBranch.findUnique({
      where: { id: appointment.clinicBranchId },
      select: { clinicId: true },
    });
    if (branch) {
      const membership = await db.clinicMembership.findUnique({
        where: {
          clinicId_userId: { clinicId: branch.clinicId, userId: actorUserId },
        },
      });
      if (membership) return;
    }
  }

  throw new AuthorizationError(
    "FORBIDDEN",
    "You cannot join this video consult.",
    403,
  );
}

/** Per-participant Twilio identity so doctor + patient can share one room. */
function videoIdentity(actorUserId: string) {
  return `user_${actorUserId.slice(0, 28)}`;
}

export async function joinVideoConsult(
  db: PrismaClient,
  actorUserId: string,
  appointmentId: string,
): Promise<{ appointment: AppointmentWithRelations; accessToken?: string }> {
  const appointment = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: appointmentInclude,
  });
  if (!appointment) {
    throw new AuthorizationError(
      "APPOINTMENT_NOT_FOUND",
      "Appointment not found.",
      404,
    );
  }
  if (
    appointment.patientUserId === actorUserId &&
    appointment.paymentStatus === "PENDING" &&
    (appointment.feePaise ?? 0) > 0
  ) {
    throw new AuthorizationError(
      "PAYMENT_REQUIRED",
      "Pay the consultation fee to join this video visit.",
      402,
    );
  }
  if (appointment.modality !== "TELEMEDICINE") {
    throw new AuthorizationError(
      "NOT_TELEMEDICINE",
      "This appointment is not a video consult.",
      400,
    );
  }
  if (
    appointment.status !== "CONFIRMED" &&
    appointment.status !== "CHECKED_IN" &&
    appointment.status !== "IN_CONSULTATION"
  ) {
    throw new AuthorizationError(
      "INVALID_STATE",
      `Cannot join video in status ${appointment.status}.`,
      409,
    );
  }

  await assertCanJoinVideo(db, actorUserId, appointment);
  const identity = videoIdentity(actorUserId);

  if (appointment.videoJoinUrl && appointment.videoRoomId) {
    const provider = getVideoRoomProvider();
    const accessToken = provider.mintAccessToken
      ? await provider.mintAccessToken(
          appointment.id,
          appointment.videoRoomId,
          identity,
        )
      : undefined;
    return { appointment, accessToken };
  }

  const room = await getVideoRoomProvider().createRoom(
    appointment.id,
    identity,
  );
  const updated = await db.$transaction(async (tx) => {
    const row = await tx.appointment.update({
      where: { id: appointment.id },
      data: {
        videoRoomId: room.roomId,
        videoJoinUrl: room.joinUrl,
        videoProvider: room.provider,
        videoStartedAt: appointment.videoStartedAt ?? new Date(),
        ...(appointment.status === "CONFIRMED"
          ? {
              status: "IN_CONSULTATION",
              statusHistory: {
                create: {
                  fromStatus: "CONFIRMED",
                  toStatus: "IN_CONSULTATION",
                  actorId: actorUserId,
                  metadata: { via: "video_join" },
                },
              },
            }
          : {}),
      },
      include: appointmentInclude,
    });
    await tx.auditLog.create({
      data: {
        actorId: actorUserId,
        action: "appointment.video_joined",
        entityType: "appointment",
        entityId: appointment.id,
        metadata: { provider: room.provider, roomId: room.roomId },
      },
    });
    return row;
  });
  return { appointment: updated, accessToken: room.accessToken };
}
