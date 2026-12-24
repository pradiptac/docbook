import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { doctorLetterheadSample } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { pdfResponse, snapshotPdf } from "@/lib/rx-pdf";

/** A sample prescription PDF on the doctor's own letterhead, with their signature. */
export async function GET() {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  try {
    const { pdf } = await snapshotPdf(
      await doctorLetterheadSample(prisma, authz.userId),
    );
    return pdfResponse(pdf, "prescription-sample.pdf");
  } catch (error) {
    return jsonError(error);
  }
}
