import { prisma } from "@docbook/database";
import { listDoctorOpinions } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Second-opinion requests sent to you: open ones first (soonest due), then the rest. */
export async function GET() {
  return meRoute(
    (userId) => listDoctorOpinions(prisma, userId).then((items) => ({ items })),
    { roles: ["DOCTOR"] },
  );
}
