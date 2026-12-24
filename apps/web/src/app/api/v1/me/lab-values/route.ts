import { prisma } from "@docbook/database";
import { addLabValue, LAB_TESTS, listLabTrends } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Lab result trends for the patient, or a family member with `?member=`. */
export async function GET(request: Request) {
  const member = new URL(request.url).searchParams.get("member") || null;
  return meRoute(async (userId) => ({
    tests: LAB_TESTS,
    trends: await listLabTrends(prisma, userId, member),
  }));
}

/** Add a result: `{ test, value, takenOn (YYYY-MM-DD), familyMemberId?, note? }`. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => addLabValue(prisma, userId, body), {
    status: 201,
  });
}
