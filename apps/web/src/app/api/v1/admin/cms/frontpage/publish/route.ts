import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@docbook/database";
import { publishFrontpage } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function POST() {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const page = await publishFrontpage(prisma, authz.userId);
    revalidatePath("/");
    return Response.json(
      { page },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}