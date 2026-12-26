import { prisma } from "@docbook/database";
import { planCertificate } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan L3: the certificate for a finished home exercise or diet plan (404 until it is finished with at least half its days logged). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute((userId) => planCertificate(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
