import { prisma } from "@docbook/database";
import { AuthorizationError, publicHealthEvent } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";
import { getSession } from "@/lib/session";

/** Public (Plan K1): one event. Signed in, also lists you and your family with any places booked. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  return publicRoute(async () => {
    const session = await getSession().catch(() => null);
    const data = await publicHealthEvent(
      prisma,
      slug,
      session?.user.id ?? null,
    );
    if (!data)
      throw new AuthorizationError("EVENT_NOT_FOUND", "Event not found.", 404);
    return data;
  });
}
