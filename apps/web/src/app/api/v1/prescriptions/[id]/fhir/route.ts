import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  loadPrescriptionForViewer,
  prescriptionFhirBundle,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";
import { snapshotPdf } from "@/lib/rx-pdf";
import { publicBaseUrl } from "@/lib/share-qr";

type Ctx = { params: Promise<{ id: string }> };

/**
 * The signed prescription as a FHIR R4 PrescriptionRecord bundle (ABDM / ABHA
 * format), with the PDF inside. `?download=1` saves it as a file.
 */
export async function GET(request: Request, context: Ctx) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const { id } = await context.params;
    const { snapshot, replaced } = await loadPrescriptionForViewer(
      prisma,
      { userId: authed.userId, isAdmin: authed.roles.includes("SUPER_ADMIN") },
      id,
    );
    const rx = await prisma.prescription.findUniqueOrThrow({
      where: { id },
      select: {
        patientUserId: true,
        patient: {
          select: { patientProfile: { select: { abhaAddress: true } } },
        },
      },
    });
    const { pdf } = await snapshotPdf(snapshot, { replaced });
    const bundle = prescriptionFhirBundle(snapshot, {
      prescriptionId: id,
      patientId: rx.patientUserId,
      abhaAddress: rx.patient.patientProfile?.abhaAddress ?? null,
      pdfBase64: pdf.toString("base64"),
      baseUrl: publicBaseUrl(),
    });
    const download = new URL(request.url).searchParams.get("download") === "1";
    const name = `${snapshot.rxNumber ?? "prescription"}-fhir.json`;
    return new Response(JSON.stringify(bundle, null, 2), {
      headers: {
        "content-type": "application/fhir+json; charset=utf-8",
        "cache-control": "private, no-store",
        ...(download
          ? { "content-disposition": `attachment; filename="${name}"` }
          : {}),
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
