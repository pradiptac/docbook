import { prisma } from "@docbook/database";
import { uploadCmsImage } from "@docbook/business-logic";
import { meRoute, readUpload } from "@/lib/me-route";

/** Doctors and editors: upload an article image (cover or inline). Re-encoded to WebP and kept in the media library. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const file = await readUpload(request);
      return uploadCmsImage(prisma, {
        fileName: file.fileName || "image",
        body: file.body,
        actorId: userId,
        alt: file.field("alt")?.slice(0, 200),
        folder: "Articles",
      });
    },
    { roles: ["DOCTOR", "SUPER_ADMIN"], status: 201 },
  );
}
