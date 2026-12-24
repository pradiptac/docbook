import { prisma } from "@docbook/database";
import { checkConsultSafety, type RxLine } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Safety checks for the draft prescription: allergies, the same medicine
 * twice, two of one class, daily maximums, children's doses, pregnancy and
 * breastfeeding. Body `{ items: RxLine[] }`.
 */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      const items = (Array.isArray(b.items) ? (b.items as RxLine[]) : [])
        .slice(0, 30)
        .map((i) => ({
          medicineName: String(i.medicineName ?? "").slice(0, 120),
          dosage: typeof i.dosage === "string" ? i.dosage : null,
          genericName: typeof i.genericName === "string" ? i.genericName : null,
          form: typeof i.form === "string" ? i.form : null,
          frequency: typeof i.frequency === "string" ? i.frequency : null,
          duration: typeof i.duration === "string" ? i.duration : null,
          instructions:
            typeof i.instructions === "string" ? i.instructions : null,
        }));
      const weightKg =
        typeof b.weightKg === "number" && b.weightKg > 0 && b.weightKg < 400
          ? b.weightKg
          : null;
      return checkConsultSafety(prisma, userId, id, items, { weightKg });
    },
    { roles: ["DOCTOR", "SUPER_ADMIN"] },
  );
}
