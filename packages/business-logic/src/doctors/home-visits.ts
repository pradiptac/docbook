import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { cleanHomeVisitPincodes } from "../appointments/home-visit";

export type HomeVisitSettings = {
  offersHomeVisits: boolean;
  homeVisitFeePaise: number | null;
  homeVisitPincodes: string[];
  consultationFeePaise: number | null;
};

export async function getHomeVisitSettings(db: PrismaClient, userId: string): Promise<HomeVisitSettings> {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { offersHomeVisits: true, homeVisitFeePaise: true, homeVisitPincodes: true, consultationFeePaise: true },
  });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return d;
}

/** Save the signed-in doctor's home visit settings. */
export async function updateHomeVisitSettings(
  db: PrismaClient,
  userId: string,
  input: { offersHomeVisits: boolean; homeVisitFeePaise: number | null; homeVisitPincodes: string[] },
): Promise<HomeVisitSettings> {
  const pincodes = cleanHomeVisitPincodes(input.homeVisitPincodes);
  if (input.offersHomeVisits && pincodes.length === 0) {
    throw new AuthorizationError("VALIDATION_ERROR", "Add at least one PIN code you visit.", 400);
  }
  const fee = input.homeVisitFeePaise;
  if (fee != null && (!Number.isInteger(fee) || fee < 0 || fee > 10_000_000)) {
    throw new AuthorizationError("VALIDATION_ERROR", "Enter a fee between ₹0 and ₹1,00,000.", 400);
  }
  const d = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!d) throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return db.doctorProfile.update({
    where: { id: d.id },
    data: { offersHomeVisits: input.offersHomeVisits, homeVisitFeePaise: fee, homeVisitPincodes: pincodes },
    select: { offersHomeVisits: true, homeVisitFeePaise: true, homeVisitPincodes: true, consultationFeePaise: true },
  });
}
