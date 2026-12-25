import { prisma } from "@docbook/database";
import { listPregnancies, startPregnancy } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Pregnancies you follow, and who you can start one for. */
export async function GET() {
  return meRoute((userId) => listPregnancies(prisma, userId));
}

/** `{ member?: "self" | familyMemberId, lmpDate?: "yyyy-mm-dd", dueDate?: "yyyy-mm-dd" }` (one of the dates). */
export async function POST(request: Request) {
  const b = await readJson(request);
  return meRoute((userId) => startPregnancy(prisma, userId, b), {
    status: 201,
  });
}
