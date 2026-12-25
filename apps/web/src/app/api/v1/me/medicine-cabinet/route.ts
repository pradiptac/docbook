import { prisma } from "@docbook/database";
import { addCabinetItem, listCabinet } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Medicines kept at home, expired and expiring first. */
export async function GET() {
  return meRoute((userId) => listCabinet(prisma, userId));
}

/** `{ name, strength?, form?, quantity?, expiresOn?: "yyyy-mm" | "yyyy-mm-dd", note? }` */
export async function POST(request: Request) {
  const b = await readJson(request);
  return meRoute((userId) => addCabinetItem(prisma, userId, b), {
    status: 201,
  });
}
