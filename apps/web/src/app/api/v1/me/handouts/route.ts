import { prisma } from "@docbook/database";
import { listPatientHandouts } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Leaflets your doctors gave you and your family, newest first. Optional query: `appointmentId`. */
export async function GET(request: Request) {
  const appointmentId =
    new URL(request.url).searchParams.get("appointmentId") ?? undefined;
  return meRoute((userId) =>
    listPatientHandouts(prisma, userId, appointmentId),
  );
}
