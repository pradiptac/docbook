import { prisma } from "@docbook/database";
import {
  readTourismPartnerDocument,
  removeTourismPartnerDocument,
} from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Download a proof document: the applicant's own, or any for a Super Admin (audited). Always sent as a download. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => {
      const file = await readTourismPartnerDocument(prisma, userId, id);
      return new Response(new Uint8Array(file.body), {
        headers: {
          "content-type": file.contentType,
          "content-disposition": `attachment; filename="document"; filename*=UTF-8''${encodeURIComponent(file.fileName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      });
    },
    { inPerson: true, limit: { key: "partner-document-read", perHour: 200 } },
  );
}

/** Remove a proof document while the application can be changed. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    (userId) => removeTourismPartnerDocument(prisma, userId, id),
    { inPerson: true, limit: { key: "partner-document", perHour: 30 } },
  );
}
