import { connection } from "next/server";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";
import { certificatePdfFor, pdfResponse } from "@/lib/rx-pdf";

type Ctx = { params: Promise<{ id: string }> };

/** Medical certificate as a PDF on the visit's letterhead. `?download=1` saves it. */
export async function GET(request: Request, context: Ctx) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const { id } = await context.params;
    const { pdf, fileName } = await certificatePdfFor(
      { userId: authed.userId, isAdmin: authed.roles.includes("SUPER_ADMIN") },
      id,
    );
    return pdfResponse(
      pdf,
      fileName,
      new URL(request.url).searchParams.get("download") === "1",
    );
  } catch (error) {
    return jsonError(error);
  }
}
