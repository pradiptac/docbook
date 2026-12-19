import { prisma } from "@docbook/database";
import { AuthorizationError, listInstantConsultPrices, setInstantConsultPrice } from "@docbook/business-logic";
import { instantConsultPriceSchema } from "@docbook/validation";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: instant consult price per speciality and per problem, plus the platform settings. */
export async function GET() {
  return meRoute(() => listInstantConsultPrices(prisma), { roles: ["SUPER_ADMIN"] });
}

/** Set or clear one price: `{ kind: "speciality" | "concern", id, feePaise | null }`. */
export async function PUT(request: Request) {
  return meRoute(
    async (userId) => {
      const parsed = instantConsultPriceSchema.safeParse(await readJson(request));
      if (!parsed.success) throw new AuthorizationError("VALIDATION_ERROR", "Check the price.", 400);
      return setInstantConsultPrice(prisma, userId, parsed.data);
    },
    { roles: ["SUPER_ADMIN"] },
  );
}
