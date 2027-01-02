import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { canBookVideo } from "../doctors/service";

/** Practice locations and active clinic associations a patient can book against. */
export async function listDoctorBookingContexts(
  db: PrismaClient,
  doctorSlug: string,
) {
  const doctor = await db.doctorProfile.findUnique({
    where: { slug: doctorSlug },
    include: {
      locations: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      associations: {
        where: {
          status: "ACTIVE",
          permissions: { canReceiveBookings: true },
        },
        include: {
          branch: true,
          clinic: { select: { id: true, name: true, slug: true } },
          schedules: { where: { isActive: true }, take: 1 },
        },
      },
    },
  });
  if (!doctor || doctor.verificationStatus !== "APPROVED") {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor is not available for booking.",
      404,
    );
  }

  return {
    doctor: {
      id: doctor.id,
      slug: doctor.slug,
      displayName: doctor.displayName,
      consultationFeePaise: doctor.consultationFeePaise,
      offersTelemedicine: await canBookVideo(db, doctor),
      offersHomeVisits: doctor.offersHomeVisits && doctor.homeVisitPincodes.length > 0,
      homeVisitFeePaise: doctor.homeVisitFeePaise ?? doctor.consultationFeePaise,
      homeVisitPincodes: doctor.offersHomeVisits ? doctor.homeVisitPincodes : [],
    },
    locations: doctor.locations.map((l) => ({
      id: l.id,
      name: l.name,
      city: l.city,
      state: l.state,
      isPrimary: l.isPrimary,
      kind: "practice" as const,
    })),
    associations: doctor.associations.map((a) => ({
      id: a.id,
      kind: "clinic" as const,
      clinicName: a.clinic.name,
      clinicSlug: a.clinic.slug,
      branch: {
        id: a.branch.id,
        name: a.branch.name,
        city: a.branch.city,
        state: a.branch.state,
      },
      hasSchedule: Boolean(
        a.schedules[0]?.weeklyAvailability ?? doctor.weeklyAvailability,
      ),
    })),
  };
}
