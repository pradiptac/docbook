import { prisma } from "@docbook/database";
import { myExercises } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan L1: home exercises your doctor has set for you or your family, with today's list, this week and how to do each one. `?lang=hi` for Hindi. */
export async function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute((userId) => myExercises(prisma, userId, lang), {
    roles: ["PATIENT"],
  });
}
