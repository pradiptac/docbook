import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { confirmAccountPhone, requestAccountPhoneCode } from "@docbook/business-logic";
import { ownContactChange } from "@/lib/own-contact";

/** Send a code to a mobile number (`phone`) to put on the signed-in account. */
export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as { phone?: unknown } | null;
  return ownContactChange((userId) => requestAccountPhoneCode(prisma, userId, body?.phone));
}

/** Save the number with its `code`; it is then marked verified. */
export async function PUT(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as { phone?: unknown; code?: unknown } | null;
  return ownContactChange((userId) => confirmAccountPhone(prisma, userId, body ?? {}));
}
