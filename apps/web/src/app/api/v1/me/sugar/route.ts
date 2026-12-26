import { prisma } from "@docbook/database";
import { mySugar, updateMySugar } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan Q1: Steady sugar: today's readings, the last 7 and 30 days against personal targets, HbA1c, foot and eye checks and settings. */
export async function GET() {
  return meRoute(async (userId) => mySugar(prisma, userId), {
    roles: ["PATIENT"],
  });
}

/** Plan Q1: `{ action: "setup", conditions: ("diabetes" \| "bp")[], lowRisk? }`, `{ action: "reading", type: "sugar" \| "bp", value, value2? (BP lower number), context? ("fasting" \| "after_meal" \| "random"), takenAt? }`, `{ action: "hba1c", value, takenOn: "YYYY-MM-DD" }`, `{ action: "foot", result: "ok" \| "concern" }`, `{ action: "eye", day? }`, `{ action: "targets", targets: { fastingLow?, fastingHigh?, afterMealHigh?, sysHigh?, diaHigh? } }`, `{ action: "settings", reminderTime?: "HH:MM" \| null, familyAlerts? }`, `{ action: "stop" }` or `{ action: "restart" }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => updateMySugar(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
