import { prisma } from "@docbook/database";
import { searchReferralDoctors } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Doctors you can refer to, by name or speciality (`?q=`, at least 2 letters). */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return meRoute((userId) => searchReferralDoctors(prisma, userId, q), {
    roles: ["DOCTOR"],
  });
}
