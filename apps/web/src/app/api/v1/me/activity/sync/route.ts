import { prisma } from "@docbook/database";
import { syncPhoneDays } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Whole days from the connected phone: `{ deviceId, days: [{ date, steps?, distanceKm?, calories?, sleepMinutes?, restingPulse?, heart?, workouts?, readings? }] }`, up to 10. Sending a day again changes nothing. */
export async function POST(request: Request) {
  return meRoute(async (userId) => syncPhoneDays(prisma, userId, await readJson(request)), { roles: ["PATIENT"] });
}
