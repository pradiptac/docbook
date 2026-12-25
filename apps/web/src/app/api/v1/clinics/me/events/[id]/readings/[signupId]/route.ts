import { prisma } from "@docbook/database";
import { saveCampReading } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/**
 * Plan K2: save or correct a person's camp readings `{ systolic, diastolic, sugar, sugarContext, heightCm, weightKg, note, consent }`.
 * With `consent` the readings also go on the person's Docbook health record.
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; signupId: string }> },
) {
  const { id, signupId } = await params;
  return meRoute(
    async (userId) =>
      saveCampReading(
        prisma,
        userId,
        "clinic",
        id,
        signupId,
        await readJson(request),
      ),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
