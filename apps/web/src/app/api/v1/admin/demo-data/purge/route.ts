import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { purgeDemoData } from "@docbook/business-logic";
import { adminDemoPurgeSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/**
 * Delete demo-flagged doctors and clinics (and their otherwise unused
 * accounts). Profiles with paid payments are skipped. Body: {"confirm":"PURGE"}.
 */
export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const parsed = adminDemoPurgeSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return Response.json(
      {
        code: "CONFIRMATION_REQUIRED",
        message: 'Send {"confirm":"PURGE"} to delete demo data.',
      },
      { status: 400, headers: noStore },
    );
  }
  try {
    const result = await purgeDemoData(prisma, authz.userId);
    return Response.json(result, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
