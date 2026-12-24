import { prisma } from "@docbook/database";
import { doctorOutcomes } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** How patients felt three days after your visits (`?days=30|90|180`). Only you see this. */
export async function GET(request: Request) {
  const raw = Number(new URL(request.url).searchParams.get("days") ?? 90);
  const days = [30, 90, 180].includes(raw) ? raw : 90;
  return meRoute((userId) => doctorOutcomes(prisma, userId, new Date(), days), {
    roles: ["DOCTOR"],
  });
}
