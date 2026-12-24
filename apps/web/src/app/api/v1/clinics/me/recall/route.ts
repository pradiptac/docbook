import { prisma } from "@docbook/database";
import {
  ownedClinicIdOrThrow,
  recallCounts,
  recallList,
  sendRecallReminder,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Patients of the owner's clinic who should come back. Query: `reason`. */
export async function GET(request: Request) {
  const reason = new URL(request.url).searchParams.get("reason");
  return meRoute(
    async (userId) => {
      const all = await recallList(prisma, {
        clinicId: await ownedClinicIdOrThrow(prisma, userId),
      });
      return {
        counts: recallCounts(all),
        results: reason
          ? all.filter((r) => r.reasons.some((x) => x.reason === reason))
          : all,
      };
    },
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}

/** Send one patient a "time to come back" message. Body: `appointmentId`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    async (userId) =>
      sendRecallReminder(
        prisma,
        userId,
        { clinicId: await ownedClinicIdOrThrow(prisma, userId) },
        String(body.appointmentId ?? ""),
      ),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
