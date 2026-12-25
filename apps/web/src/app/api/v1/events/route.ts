import { prisma } from "@docbook/database";
import { publicHealthEvents } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Public (Plan K1): upcoming health camps, talks and classes, soonest first. Filter by `city` (slug), `kind` (camp, talk, class) or `topic`. */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  return publicRoute(
    () =>
      publicHealthEvents(prisma, {
        city: sp.get("city"),
        kind: sp.get("kind"),
        topic: sp.get("topic"),
      }),
    { headers: { "cache-control": "public, max-age=60" } },
  );
}
