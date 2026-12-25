import { prisma } from "@docbook/database";
import { attachCheckinPhoto } from "@docbook/business-logic";
import { meRoute, readUpload } from "@/lib/me-route";

/** Plan J2: a wound photo for today's check-in: multipart `file` (JPG, PNG or WebP up to 5 MB). Save the check-in first. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute(
    async (userId) => {
      const up = await readUpload(request);
      return attachCheckinPhoto(prisma, userId, id, { body: up.body }, lang);
    },
    { roles: ["PATIENT"], status: 201 },
  );
}
