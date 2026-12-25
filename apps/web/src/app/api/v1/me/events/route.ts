import { prisma } from "@docbook/database";
import { myHealthEvents } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan K1: your places at health camps and classes, and waitlist places with your number in line. */
export async function GET() {
  return meRoute((userId) => myHealthEvents(prisma, userId), {
    roles: ["PATIENT"],
  });
}
