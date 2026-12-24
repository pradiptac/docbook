import { prisma } from "@docbook/database";
import { revokeCertificate } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Withdraw a certificate. Its QR code then shows it as withdrawn. */
export async function DELETE(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => revokeCertificate(prisma, userId, id), {
    roles: ["DOCTOR"],
  });
}
