import { prisma } from "@docbook/database";
import { flushListingEvents, getReachStore, recordListingEvents } from "@docbook/business-logic";
import { getSession } from "@/lib/session";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { limitByIp, publicRoute, noStore } from "@/lib/public-route";

/**
 * Listing views and clicks beacon `{ events: [{ d, c?, p, t }] }`: one view per
 * person per day, bots skipped. Counts are batched and written by the worker.
 */
export async function POST(request: Request) {
  const limited = await limitByIp(request, "reach-events", 120, 60_000);
  if (limited) return limited;
  const raw = await request.text();
  let body: unknown = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return Response.json({ code: "VALIDATION_ERROR", message: "Invalid JSON." }, { status: 400, headers: noStore });
  }
  const session = await getSession().catch(() => null);
  return publicRoute(async () => {
    const store = getReachStore();
    const result = await recordListingEvents(prisma, store, body, {
      userId: session?.user?.id ?? null,
      ip: clientIpFromHeaders((n) => request.headers.get(n)),
      userAgent: request.headers.get("user-agent"),
    });
    // Without Redis there is no worker batch: write the counts now.
    if (store.kind === "memory") await flushListingEvents(prisma, store);
    return result;
  });
}
