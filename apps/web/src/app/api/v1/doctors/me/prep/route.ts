import { prisma } from "@docbook/database";
import { prepForDay } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Pre-visit briefs for every visit today or tomorrow (`?day=today|tomorrow`). */
export async function GET(request: Request) {
  const day =
    new URL(request.url).searchParams.get("day") === "tomorrow"
      ? "tomorrow"
      : "today";
  return meRoute((userId) => prepForDay(prisma, userId, day), {
    roles: ["DOCTOR"],
  });
}
