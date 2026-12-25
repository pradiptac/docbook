import { prisma } from "@docbook/database";
import { postVisitPhoto } from "@docbook/business-logic";
import { meRoute, readUpload } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Multipart `file` (JPG, PNG or WebP up to 10 MB) and optional `caption`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => {
      const up = await readUpload(request);
      return postVisitPhoto(
        prisma,
        userId,
        id,
        { body: up.body, fileName: up.fileName },
        up.field("caption"),
      );
    },
    { status: 201 },
  );
}
