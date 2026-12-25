import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { callBackCsv } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Plan K3: download the call-back list (people with readings outside the usual range) as a CSV file. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const authz = await requireAuthedUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  try {
    const { filename, csv } = await callBackCsv(
      prisma,
      authz.userId,
      "clinic",
      id,
    );
    return new Response(csv, {
      headers: {
        "cache-control": "private, no-store",
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
