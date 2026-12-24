import { prisma } from "@docbook/database";
import { deleteQuickReply, updateQuickReply } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Edit a saved reply: `{ title, body }`. */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  const body = await readJson(request);
  return meRoute(
    (userId) =>
      updateQuickReply(prisma, userId, id, {
        title: body.title,
        body: body.body,
      }),
    { roles: ["DOCTOR"] },
  );
}

export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => deleteQuickReply(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
