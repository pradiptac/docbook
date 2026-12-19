import { prisma } from "@docbook/database";
import { listPatientFollowUps, setFollowUp } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The patient's open follow-ups. */
export async function GET() {
  return meRoute(async (userId) => ({ followUps: await listPatientFollowUps(prisma, userId) }));
}

/** Doctor sets a follow-up: `{ appointmentId, inDays | dueDate, note }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return setFollowUp(prisma, userId, {
        appointmentId: String(b.appointmentId ?? ""),
        inDays: b.inDays == null ? undefined : Number(b.inDays),
        dueDate: typeof b.dueDate === "string" ? b.dueDate : undefined,
        note: typeof b.note === "string" ? b.note : null,
      });
    },
    { roles: ["DOCTOR", "SUPER_ADMIN"], status: 201 },
  );
}
