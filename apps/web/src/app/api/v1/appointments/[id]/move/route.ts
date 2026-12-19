import { prisma } from "@docbook/database";
import { rescheduleVisit, toAppointmentDto } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Props = { params: Promise<{ id: string }> };

/** `{ startsAt, reason? }`: move the visit in place (patient, doctor, clinic or admin). */
export async function POST(request: Request, { params }: Props) {
  const { id } = await params;
  return meRoute(async (userId) => {
    const b = await readJson(request);
    const { appointment, by } = await rescheduleVisit(prisma, userId, id, {
      startsAt: String(b.startsAt ?? ""),
      reason: typeof b.reason === "string" ? b.reason : null,
    });
    return { appointment: toAppointmentDto(appointment), by };
  });
}
