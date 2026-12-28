import { prisma } from "@docbook/database";
import { declinePrivacyRequestAsAdmin, erasePrivacyRequest, preparePrivacyExport } from "@docbook/business-logic";
import { privacyRequestActionSchema } from "@docbook/validation";
import { assertInPerson } from "@/lib/in-person";
import { meRoute, readJson } from "@/lib/me-route";
import { checked } from "@/lib/tourism-route";

/** Super Admin: prepare the data copy, decline with a `reason` the person can read, or erase the account for good (with `confirm: "ERASE"`). 409 with the reason when the account still has duties or open work. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return meRoute(
    async (userId, _roles, impersonated) => {
      assertInPerson(impersonated);
      const input = checked(privacyRequestActionSchema, await readJson(request));
      if (input.action === "decline") return declinePrivacyRequestAsAdmin(prisma, userId, id, input.reason);
      return input.action === "erase" ? erasePrivacyRequest(prisma, userId, id) : preparePrivacyExport(prisma, userId, id);
    },
    { roles: ["SUPER_ADMIN"] },
  );
}
