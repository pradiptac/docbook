import { prisma } from "@docbook/database";
import { createOwnTip, listOwnTips } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const scopeOf = (v: unknown) => (v === "clinic" ? "clinic" : "doctor");
const ROLES = ["DOCTOR", "CLINIC_OWNER", "SUPER_ADMIN"] as const;

/** Plan I1: tips a doctor (`?scope=doctor`) or clinic (`?scope=clinic`) pinned for patients who have visited, with how often they were shown. */
export async function GET(request: Request) {
  const scope = scopeOf(new URL(request.url).searchParams.get("scope"));
  return meRoute((userId) => listOwnTips(prisma, userId, scope), {
    roles: [...ROLES],
  });
}

/** `{ scope, title, body, titleHi?, bodyHi?, topic?, pinFrom?, pinUntil? }` (dates yyyy-mm-dd; up to 90 days) */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return createOwnTip(prisma, userId, scopeOf(b.scope), b);
    },
    { roles: [...ROLES], status: 201 },
  );
}
