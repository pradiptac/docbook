import { prisma } from "@docbook/database";
import { myFalls, updateMyFalls } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan M2: falls noted in the last two years, the home safety checklist, the yearly fall-risk check and the balance exercise suggestion. */
export async function GET() {
  return meRoute(async (userId) => myFalls(prisma, userId), {
    roles: ["PATIENT"],
  });
}

/** Plan M2: `{ action: "fall", fall: { day?, minute?, place, hurt?, gotUp?, note? } }` (caregivers are told), `{ action: "removeFall", fallId }`, `{ action: "safety", answers: { item: "yes" | "no" | "na" } }` or `{ action: "risk", yes: [questionKey] }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => updateMyFalls(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
