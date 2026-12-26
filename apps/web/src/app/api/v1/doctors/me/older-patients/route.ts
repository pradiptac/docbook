import { prisma } from "@docbook/database";
import { doctorOlderCare, logOlderCareCall } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan M3: your older patients (daily check-in or falls tools) who may need a call, with the reasons, the last call and this month's call outcomes. */
export async function GET() {
  return meRoute((userId) => doctorOlderCare(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Plan M3: note how a call went: `{ patientUserId, outcome: "fine" | "needs_visit" | "booked" | "no_answer" | "message", note? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => logOlderCareCall(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
