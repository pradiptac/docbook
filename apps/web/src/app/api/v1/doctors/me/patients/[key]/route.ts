import { prisma } from "@docbook/database";
import { getMyPatient } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ key: string }> };

/** One patient's file: contact, allergies, follow-ups, and every visit with you, with your notes. Only patients who have booked you. */
export async function GET(_request: Request, context: Ctx) {
  const key = decodeURIComponent((await context.params).key);
  return meRoute((userId) => getMyPatient(prisma, userId, key, undefined, 1000), { roles: ["DOCTOR"] });
}
