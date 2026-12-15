import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  requestEinvoiceAsAdmin,
  requestEinvoiceForUser,
} from "@docbook/business-logic";
import { requestEinvoiceSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  await connection();
  const authz = await requireAuthedUser();
  if (authz instanceof Response) return authz;
  const { id } = await params;

  const body = await request.json().catch(() => ({}));
  const parsed = requestEinvoiceSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid e-invoice request.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const invoice = authz.roles.includes("SUPER_ADMIN")
      ? await requestEinvoiceAsAdmin(prisma, authz.userId, id, parsed.data)
      : await requestEinvoiceForUser(prisma, authz.userId, id, parsed.data);
    return Response.json(
      { invoice },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
