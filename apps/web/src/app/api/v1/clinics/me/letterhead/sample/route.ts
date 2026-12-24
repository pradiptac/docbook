import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { clinicLetterheadSample } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { pdfResponse, snapshotPdf } from "@/lib/rx-pdf";

/** A sample prescription PDF on the clinic's letterhead. */
export async function GET() {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER"]);
  if (authz instanceof Response) return authz;
  try {
    const { pdf } = await snapshotPdf(
      await clinicLetterheadSample(prisma, authz.userId),
    );
    return pdfResponse(pdf, "letterhead-sample.pdf");
  } catch (error) {
    return jsonError(error);
  }
}
