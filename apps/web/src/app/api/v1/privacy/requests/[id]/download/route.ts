import { prisma } from "@docbook/database";
import { readDataCopy } from "@docbook/business-logic";
import { assertInPerson } from "@/lib/in-person";
import { meRoute } from "@/lib/me-route";

/** Download my prepared data copy (JSON file). For 7 days, and only for the person it is about. */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return meRoute(async (userId, _roles, impersonated) => {
    assertInPerson(impersonated);
    const copy = await readDataCopy(prisma, userId, id);
    return new Response(JSON.stringify(copy, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'attachment; filename="my-doctorx-data.json"',
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  });
}
