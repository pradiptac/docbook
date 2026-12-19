import { prisma } from "@docbook/database";
import { sendRecall } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Doctor sends a "time for a check-up" nudge: `{ patientUserId, familyMemberId?, message? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return sendRecall(prisma, userId, {
        patientUserId: String(b.patientUserId ?? ""),
        familyMemberId: typeof b.familyMemberId === "string" && b.familyMemberId ? b.familyMemberId : null,
        message: typeof b.message === "string" ? b.message : null,
      });
    },
    { roles: ["DOCTOR", "SUPER_ADMIN"] },
  );
}
