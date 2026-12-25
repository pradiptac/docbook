import { prisma } from "@docbook/database";
import { dailyTip } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan I1: today's health tip and this week's quiz (`?lang=hi` for Hindi where written). Showing them records them as seen. */
export async function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute((userId) => dailyTip(prisma, userId, lang), {
    roles: ["PATIENT"],
  });
}
