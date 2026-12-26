import { prisma } from "@docbook/database";
import { myBreathe, updateMyBreathe } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan O1: the breathing plan (asthma or COPD action plan), today's check, the last 7 and 14 days, inhaler technique and the monthly control check. */
export async function GET() {
  return meRoute(async (userId) => myBreathe(prisma, userId), {
    roles: ["PATIENT"],
  });
}

/** Plan O1: `{ action: "setup", condition, reliever, preventer?, preventerDose?, inhalers, bestPeakFlow?, triggers?, amberNote?, redNote?, doctorPhone? }`, `{ action: "day", day?, feel: "fine" \| "tight" \| "bad", relieverPuffs?, nightWaking?, peakFlow?, redFlags?, triggers?, note? }`, `{ action: "technique", type, done }`, `{ action: "control", answers }`, `{ action: "settings", redAlerts }` or `{ action: "end" }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => updateMyBreathe(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
