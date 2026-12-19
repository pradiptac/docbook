import { prisma } from "@docbook/database";
import { previewDigest, queueDigestNow } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Super Admin: preview this month's patient digest (subject, HTML, text, items and audience). */
export async function GET() {
  return meRoute(() => previewDigest(prisma), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: queue this month's digest now; the worker sends it in batches. */
export async function POST() {
  return meRoute((userId) => queueDigestNow(prisma, userId), { roles: ["SUPER_ADMIN"], status: 202 });
}
