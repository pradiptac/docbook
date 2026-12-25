import { prisma } from "@docbook/database";
import { eventCertificate } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan K3: the certificate for a class series attended well (three quarters of the sessions). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute((userId) => eventCertificate(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
