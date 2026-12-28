import { prisma } from "@docbook/database";
import {
  addTourismPartnerDocument,
  AuthorizationError,
} from "@docbook/business-logic";
import { readUpload } from "@/lib/me-route";
import { tourismRoute } from "@/lib/tourism-route";

/** Add a proof document (multipart: file, kind = registration, licence, identity or other). PDF, JPG or PNG up to 5 MB, at most 6. Not scanned for viruses. */
export async function POST(request: Request) {
  return tourismRoute(
    async (userId) => {
      const { body, fileName, field } = await readUpload(request);
      const kind = field("kind");
      if (!kind)
        throw new AuthorizationError(
          "VALIDATION_ERROR",
          "Choose what the document is.",
          400,
        );
      return addTourismPartnerDocument(prisma, userId, {
        kind,
        fileName,
        body,
      });
    },
    {
      status: 201,
      inPerson: true,
      limit: { key: "partner-document", perHour: 30 },
    },
  );
}
