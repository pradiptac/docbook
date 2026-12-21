import { prisma } from "@docbook/database";
import { personTimeline, resolveTimelinePerson } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** One person's health timeline. `?member=self|<familyMemberId>&months=24` (own family only). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const member = url.searchParams.get("member");
  const months = Number(url.searchParams.get("months") ?? 24) || 24;
  return meRoute(async (userId) => {
    const person = await resolveTimelinePerson(prisma, userId, member);
    return personTimeline(prisma, userId, person, { months });
  });
}
