import { prisma } from "@docbook/database";
import { myMind, updateMyMind } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan P1: Calm mind: today's mood and sleep, the last 7 and 30 days, the two-week check, calm tools and settings. */
export async function GET() {
  return meRoute(async (userId) => myMind(prisma, userId), {
    roles: ["PATIENT"],
  });
}

/** Plan P1: `{ action: "day", day?, mood: 1-5, tags?, note?, bedtime?: "HH:MM", wakeTime?: "HH:MM", rested?: "tired" \| "okay" \| "fresh" }`, `{ action: "check", answers: { phq1, phq2, gad1, gad2 } }` (each 0 to 3) or `{ action: "settings", reminderTime?: "HH:MM" \| null, familyAlerts? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => updateMyMind(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
