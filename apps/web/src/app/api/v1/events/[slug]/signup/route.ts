import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  signUpForHealthEvent,
  takeRateLimitAsync,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";
import { limitByIp } from "@/lib/public-route";

/**
 * Plan K1: book a place `{ who: "self" | familyMemberId }`. With no seats left you join the waitlist.
 * Limited per account; the per-IP cap is loose because many phones share one mobile network address.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const limited = await limitByIp(request, "event-signup", 300, 60 * 60_000);
  if (limited) return limited;
  const { slug } = await params;
  return meRoute(
    async (userId) => {
      const r = await takeRateLimitAsync(
        `event-signup:user:${userId}`,
        30,
        60 * 60_000,
      );
      if (!r.allowed)
        throw new AuthorizationError(
          "RATE_LIMITED",
          "Too many bookings in a short time. Please try again in a little while.",
          429,
        );
      return signUpForHealthEvent(
        prisma,
        userId,
        slug,
        await readJson(request),
      );
    },
    { roles: ["PATIENT"], status: 201 },
  );
}
