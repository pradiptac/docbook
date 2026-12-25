import { prisma } from "@docbook/database";
import { myWeek } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan I4: "Your week" (`?which=this|last`; by default this week on Sunday, else last week), with a win and one thing to try next. */
export async function GET(request: Request) {
  const w = new URL(request.url).searchParams.get("which");
  const which = w === "this" || w === "last" ? w : "auto";
  return meRoute((userId) => myWeek(prisma, userId, which), {
    roles: ["PATIENT"],
  });
}
