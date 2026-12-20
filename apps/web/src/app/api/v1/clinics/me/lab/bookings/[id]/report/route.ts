import { prisma } from "@docbook/database";
import { uploadLabReport } from "@docbook/business-logic";
import { meRoute, readUpload } from "@/lib/me-route";

/** Lab staff: upload the report PDF (multipart `file`); it goes to the patient's health record. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute(async (userId) => {
    const file = await readUpload(request);
    return uploadLabReport(prisma, userId, id, { body: file.body, fileName: file.fileName });
  });
}
