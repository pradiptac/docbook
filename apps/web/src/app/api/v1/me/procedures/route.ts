import { prisma } from "@docbook/database";
import { myProcedures } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan J1: procedures your doctor has planned for you or your family, with the preparation list and information sheet. `?lang=hi` for Hindi. */
export async function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute((userId) => myProcedures(prisma, userId, lang), {
    roles: ["PATIENT"],
  });
}
