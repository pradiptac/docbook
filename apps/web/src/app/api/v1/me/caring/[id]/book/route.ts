import { prisma } from "@docbook/database";
import { bookForParent } from "@docbook/business-logic";
import { createHoldSchema } from "@docbook/validation";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Book a visit for the person you help. Same body as a hold; the fee is paid at the visit. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  const parsed = createHoldSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "Invalid booking." },
      { status: 400 },
    );
  }
  return meRoute((userId) => bookForParent(prisma, userId, id, parsed.data), {
    roles: ["PATIENT"],
    status: 201,
  });
}
