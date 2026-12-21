import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { removeDoctorAssistant, updateDoctorAssistant } from "@docbook/business-logic";
import { updateAssistantSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };
const noStore = { "cache-control": "private, no-store" };

/** Change what an assistant can do. */
export async function PATCH(request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  const parsed = updateAssistantSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "Keep at least one permission.", details: parsed.error.flatten() },
      { status: 400, headers: noStore },
    );
  }
  try {
    return Response.json(await updateDoctorAssistant(prisma, authz.userId, id, parsed.data), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Remove an assistant. Their account stays; they lose access to this practice. */
export async function DELETE(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;
  try {
    return Response.json(await removeDoctorAssistant(prisma, authz.userId, id), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
