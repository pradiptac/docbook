import { prisma } from "@docbook/database";
import { myDiet } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan L2: diet plans your doctor has set for you or your family, with today's meals, the plate check, water and this week. `?lang=hi` for Hindi. */
export async function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute((userId) => myDiet(prisma, userId, lang), {
    roles: ["PATIENT"],
  });
}
