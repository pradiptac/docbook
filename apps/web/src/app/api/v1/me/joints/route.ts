import { prisma } from "@docbook/database";
import { myJoints, updateMyJoints } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan R1: Easy joints: the chosen joints, today's pain note, the daily home exercises, the last 7, 14 and 30 days, warning signs, the flare plan, comfort tips and settings. */
export async function GET() {
  return meRoute(async (userId) => myJoints(prisma, userId), {
    roles: ["PATIENT"],
  });
}

/** Plan R1: `{ action: "setup", areas: ("knee" \| "back" \| "neck" \| "shoulder" \| "hip" \| "ankle")[], worseWith?: ("stairs" \| "sitting" \| "standing" \| "walking" \| "bending" \| "morning" \| "cold")[] }`, `{ action: "day", pain: 0-10, stiffness?: "none" \| "short" \| "long", walk?: "easy" \| "some" \| "hard", flare?: boolean, warnings?: ("hot" \| "fever" \| "numb" \| "bladder" \| "fall" \| "night")[], day?: today or yesterday "YYYY-MM-DD" }`, `{ action: "exercised", done: boolean, day? }`, `{ action: "settings", exerciseTime?: "HH:MM" \| null, familyAlerts? }`, `{ action: "stop" }` or `{ action: "restart" }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => updateMyJoints(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
