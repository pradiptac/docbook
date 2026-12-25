import { prisma } from "@docbook/database";
import { createRunChallenge, listRunChallenges } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const scopeOf = (v: unknown) => (v === "clinic" ? "clinic" : "doctor");
const ROLES = ["DOCTOR", "CLINIC_OWNER", "SUPER_ADMIN"] as const;

/** Plan I2: challenges a doctor (`?scope=doctor`) or clinic (`?scope=clinic`) runs, with members and a ranking by days taken part. */
export async function GET(request: Request) {
  const scope = scopeOf(new URL(request.url).searchParams.get("scope"));
  return meRoute((userId) => listRunChallenges(prisma, userId, scope), {
    roles: [...ROLES],
  });
}

/** `{ scope, templateKey, days: 7 | 21, startDate? }`; up to 3 running at once. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return createRunChallenge(prisma, userId, scopeOf(b.scope), b);
    },
    { roles: [...ROLES], status: 201 },
  );
}
