import { prisma } from "@docbook/database";
import { subscribeNewsletter } from "@docbook/business-logic";
import { readJson } from "@/lib/me-route";
import { limitByIp, publicRoute } from "@/lib/public-route";

/**
 * Public newsletter sign-up (double opt-in): emails a signed confirmation
 * link. Always answers `{ ok: true }`, so it never reveals who is subscribed.
 */
export async function POST(request: Request) {
  const limited = await limitByIp(request, "newsletter", 5, 60 * 60_000);
  if (limited) return limited;
  return publicRoute(async () => subscribeNewsletter(prisma, await readJson(request)), { status: 202 });
}
