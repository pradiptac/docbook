import { prisma } from "@docbook/database";
import { submitEventFeedback } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan K3: rate an event you came to `{ rating: 1-5, recommend?, comment? }`. Send again to change it. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  return meRoute(
    async (userId) =>
      submitEventFeedback(prisma, userId, slug, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
