import { prisma } from "@docbook/database";
import { sendConfirmNudge, visitsAtRisk } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";
import { doctorScope } from "@/lib/growth-scope";

/** Visits in the next 48 hours with their no-show risk and the reasons. */
export async function GET() {
  return meRoute(
    async (userId) => visitsAtRisk(prisma, await doctorScope(userId)),
    { roles: ["DOCTOR"] },
  );
}

/** Ask one patient to confirm (once per visit). Body: `appointmentId`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    async (userId) =>
      sendConfirmNudge(
        prisma,
        await doctorScope(userId),
        String(body.appointmentId ?? ""),
      ),
    { roles: ["DOCTOR"] },
  );
}
