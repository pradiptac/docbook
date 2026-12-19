import { prisma } from "@docbook/database";
import { postConsultAttachment } from "@docbook/business-logic";
import { meRoute, readUpload } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Multipart `file`: a photo (JPG, PNG, WebP) or PDF up to 10 MB, checked by its bytes. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => {
      const up = await readUpload(request);
      return postConsultAttachment(prisma, userId, id, { body: up.body, fileName: up.fileName });
    },
    { status: 201 },
  );
}
