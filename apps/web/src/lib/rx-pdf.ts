import QRCode from "qrcode";
import { prisma } from "@docbook/database";
import {
  loadPrescriptionForViewer,
  readObjectOrNull,
  renderPrescriptionPdf,
  type RxSnapshot,
} from "@docbook/business-logic";
import { publicBaseUrl } from "@/lib/share-qr";

export function rxVerifyUrl(code: string) {
  return `${publicBaseUrl()}/rx/${code}`;
}

/** Render a snapshot with its logo, signature and verify QR. */
export async function snapshotPdf(
  snapshot: RxSnapshot,
  opts: { replaced?: boolean } = {},
) {
  const verifyUrl = snapshot.verifyCode
    ? rxVerifyUrl(snapshot.verifyCode)
    : null;
  const [logo, signature, qr] = await Promise.all([
    readObjectOrNull(snapshot.letterhead.logoKey),
    snapshot.signedAt
      ? readObjectOrNull(snapshot.doctor.signatureKey)
      : Promise.resolve(null),
    verifyUrl
      ? QRCode.toBuffer(verifyUrl, {
          margin: 1,
          width: 320,
          errorCorrectionLevel: "M",
          color: { dark: "#0A4F4C", light: "#FFFFFF" },
        })
      : Promise.resolve(null),
  ]);
  const pdf = await renderPrescriptionPdf(
    snapshot,
    { logo, signature, qr },
    { verifyUrl, replaced: opts.replaced },
  );
  const name =
    `${snapshot.rxNumber ?? "prescription"}-${snapshot.patient.name}`.replace(
      /[^A-Za-z0-9-]+/g,
      "-",
    );
  return { pdf, fileName: `${name}.pdf` };
}

export function pdfResponse(pdf: Buffer, fileName: string, download = false) {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${fileName}"`,
      "cache-control": "private, no-store",
    },
  });
}

/** The prescription PDF for a viewer allowed to see it (patient, doctor, clinic team, admin). */
export async function prescriptionPdfFor(
  viewer: { userId: string; isAdmin: boolean },
  prescriptionId: string,
) {
  const { snapshot, replaced } = await loadPrescriptionForViewer(
    prisma,
    viewer,
    prescriptionId,
  );
  return snapshotPdf(snapshot, { replaced });
}
