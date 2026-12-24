import { prisma } from "@docbook/database";
import { createQuickReply, listQuickReplies } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Your saved replies, most used first, plus starters you have not added. */
export async function GET() {
  return meRoute((userId) => listQuickReplies(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Save a reply: `{ title, body }`. `{patient}` and `{doctor}` are filled in when used. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    (userId) =>
      createQuickReply(prisma, userId, { title: body.title, body: body.body }),
    { roles: ["DOCTOR"], status: 201 },
  );
}
