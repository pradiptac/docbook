import { prisma } from "@docbook/database";
import { erasePrivacyRequest, preparePrivacyExport } from "@docbook/business-logic";
import { privacyRequestActionSchema } from "@docbook/validation";
import { assertInPerson } from "@/lib/in-person";
import { meRoute, readJson } from "@/lib/me-route";
import { checked } from "@/lib/tourism-route";

/** Super Admin: prepare the data copy, or erase the account for good (with `confirm: "ERASE"`). 409 with the reason when the account still has duties or open work. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return meRoute(
    async (userId, _roles, impersonated) => {
      assertInPerson(impersonated);
      const { action } = checked(privacyRequestActionSchema, await readJson(request));
      return action === "erase" ? erasePrivacyRequest(prisma, userId, id) : preparePrivacyExport(prisma, userId, id);
    },
    { roles: ["SUPER_ADMIN"] },
  );
}
