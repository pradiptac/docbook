import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listBuilderDataOptions } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Options for builder pickers: ?source=speciality|city|doctor|clinic&q=&values=a,b */
export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const url = new URL(request.url);
  const source = url.searchParams.get("source") ?? "";
  const q = url.searchParams.get("q") ?? "";
  const values = (url.searchParams.get("values") ?? "").split(",").filter(Boolean).slice(0, 50);
  try {
    const options = await listBuilderDataOptions(prisma, source, q, values);
    return Response.json({ options }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
