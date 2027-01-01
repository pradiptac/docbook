import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { confirmAccountEmail, requestAccountEmailCode } from "@docbook/business-logic";
import { ownContactChange } from "@/lib/own-contact";

/** Email a code to verify the account address. `email` is read only when the account has no real address yet. */
export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  return ownContactChange((userId) => requestAccountEmailCode(prisma, userId, body?.email));
}

/** Mark the address verified with its `code`. */
export async function PUT(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as { email?: unknown; code?: unknown } | null;
  return ownContactChange((userId) => confirmAccountEmail(prisma, userId, body?.code));
}
