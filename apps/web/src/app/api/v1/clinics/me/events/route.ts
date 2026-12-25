import { prisma } from "@docbook/database";
import { createHealthEvent, hostEvents } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan K1: your clinic's health camps, talks and class series (upcoming and the last 60 days), with the form's choices. */
export async function GET() {
  return meRoute((userId) => hostEvents(prisma, userId, "clinic"), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}

/** Create an event as a draft: `{ kind, topic, title, summary, details, audience?, language?, venue, city, mapUrl?, clinicBranchId?, sessions[{ startsAt, endsAt, topic? }], seats, feeInr }`. Times carry an offset (India time is +05:30). */
export async function POST(request: Request) {
  return meRoute(
    async (userId) =>
      createHealthEvent(prisma, userId, "clinic", await readJson(request)),
    {
      roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
      status: 201,
    },
  );
}
