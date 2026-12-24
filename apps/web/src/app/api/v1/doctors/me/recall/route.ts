import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  recallCounts,
  recallList,
  sendRecallReminder,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

async function doctorId(userId: string) {
  const d = await prisma.doctorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!d)
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Doctor profile not found.",
      404,
    );
  return d.id;
}

/** Patients who should come back: overdue follow-ups, not feeling better, medicines running out. Query: `reason`. */
export async function GET(request: Request) {
  const reason = new URL(request.url).searchParams.get("reason");
  return meRoute(
    async (userId) => {
      const all = await recallList(prisma, {
        doctorProfileId: await doctorId(userId),
      });
      return {
        counts: recallCounts(all),
        results: reason
          ? all.filter((r) => r.reasons.some((x) => x.reason === reason))
          : all,
      };
    },
    { roles: ["DOCTOR"] },
  );
}

/** Send one patient a "time to come back" message with a booking link. Body: `appointmentId`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    async (userId) =>
      sendRecallReminder(
        prisma,
        userId,
        { doctorProfileId: await doctorId(userId) },
        String(body.appointmentId ?? ""),
      ),
    { roles: ["DOCTOR"] },
  );
}
