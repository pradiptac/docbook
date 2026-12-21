import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { visitActionInfo } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { NO_STORE, visitFromRequest } from "./shared";

/** Visit summary for the "confirm or cancel" link (POST so the token stays out of URLs and logs). */
export async function POST(request: Request) {
  await connection();
  const body = await request.json().catch(() => ({}));
  const id = await visitFromRequest(request, body);
  if (id instanceof Response) return id;
  try {
    const info = await visitActionInfo(prisma, id);
    if (!info) return Response.json({ code: "INVALID_LINK", message: "This visit was not found." }, { status: 404, headers: NO_STORE });
    return Response.json(info, { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}
