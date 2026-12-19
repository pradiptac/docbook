import { prisma } from "@docbook/database";
import { attachLabResult } from "@docbook/business-logic";
import { meRoute, readUpload } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Upload the result file: saved to the patient's health record, order marked ready. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => {
      const up = await readUpload(request);
      return attachLabResult(prisma, userId, id, { body: up.body, fileName: up.fileName });
    },
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"], status: 201 },
  );
}
