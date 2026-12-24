import { prisma } from "@docbook/database";
import { loadConsultWorkspace, savePrescriptionFromWorkspace, type RxLine } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };
const str = (v: unknown) => (typeof v === "string" ? v : null);
const DOCTOR = { roles: ["DOCTOR" as const, "SUPER_ADMIN" as const] };

export async function GET(_request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute((userId) => loadConsultWorkspace(prisma, userId, id), DOCTOR);
}

/** Save the visit's prescription: `{ items: RxLine[], notes? }`. */
export async function PUT(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(async (userId) => {
    const b = await readJson(request);
    return savePrescriptionFromWorkspace(prisma, userId, id, {
      items: Array.isArray(b.items) ? (b.items as RxLine[]) : [],
      notes: typeof b.notes === "string" ? b.notes : null,
      diagnosis: str(b.diagnosis),
      complaints: str(b.complaints),
      advice: str(b.advice),
      testsAdvised: str(b.testsAdvised),
      followUpDate: str(b.followUpDate),
      acknowledgeSafety: b.acknowledgeSafety === true,
      startedFrom: str(b.startedFrom),
      templateId: str(b.templateId),
    });
  }, DOCTOR);
}
