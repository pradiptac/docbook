import { connection } from "next/server";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";
import { pdfResponse, prescriptionPdfFor } from "@/lib/rx-pdf";

type Ctx = { params: Promise<{ id: string }> };

/** Signed prescription as a PDF on the clinic's or doctor's letterhead. `?download=1` saves it. */
export async function GET(request: Request, context: Ctx) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const { id } = await context.params;
    const { pdf, fileName } = await prescriptionPdfFor(
      { userId: authed.userId, isAdmin: authed.roles.includes("SUPER_ADMIN") },
      id,
    );
    const download = new URL(request.url).searchParams.get("download") === "1";
    return pdfResponse(pdf, fileName, download);
  } catch (error) {
    return jsonError(error);
  }
}
