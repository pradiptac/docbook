import { prisma } from "@docbook/database";
import { getIntake, saveIntake } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => getIntake(prisma, userId, id));
}

/** Pre-visit form: symptoms, sinceWhen, allergies, currentMedicines, notes. */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => {
    const b = await readJson(request);
    const s = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : null);
    return saveIntake(prisma, userId, id, {
      symptoms: s("symptoms"),
      sinceWhen: s("sinceWhen"),
      allergies: s("allergies"),
      currentMedicines: s("currentMedicines"),
      notes: s("notes"),
    });
  });
}
