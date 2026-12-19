import { prisma } from "@docbook/database";
import { deleteDoctorArticle, getMyArticle, updateDoctorArticle } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute((userId) => getMyArticle(prisma, userId, id), { roles: ["DOCTOR"] });
}

/** Save a draft (only while it is a draft or was sent back). The HTML is sanitised. */
export async function PUT(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute(async (userId) => updateDoctorArticle(prisma, userId, id, await readJson(request)), { roles: ["DOCTOR"] });
}

/** Delete a draft. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return meRoute((userId) => deleteDoctorArticle(prisma, userId, id), { roles: ["DOCTOR"] });
}
