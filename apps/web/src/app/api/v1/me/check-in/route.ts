import { prisma } from "@docbook/database";
import { dailyCheckIn, myCheckin, setMyCheckin } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan M1: the daily "I'm okay" check-in: today's state, the last 30 days, the streak and who is told. */
export async function GET() {
  return meRoute(async (userId) => myCheckin(prisma, userId), {
    roles: ["PATIENT"],
  });
}

/** Plan M1: check in for today: `{ status: "ok" | "unwell", feelings?, note? }`. Not feeling well tells caregivers straight away. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => dailyCheckIn(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}

/** Plan M1: turn the daily check-in on or off, or move its time: `{ active?, dueMinute? }` (6:00 am to 12:00 pm, half-hourly). */
export async function PUT(request: Request) {
  return meRoute(
    async (userId) => setMyCheckin(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
