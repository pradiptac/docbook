import { prisma } from "@docbook/database";
import { createDoctorArticle, listMyArticles } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The doctor's own articles in every state. */
export async function GET() {
  return meRoute((userId) => listMyArticles(prisma, userId), { roles: ["DOCTOR"] });
}

/** Start a new article draft. */
export async function POST(request: Request) {
  return meRoute(async (userId) => createDoctorArticle(prisma, userId, await readJson(request)), { roles: ["DOCTOR"], status: 201 });
}
