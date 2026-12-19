import { prisma } from "@docbook/database";
import { COMMON_ADVICE, favouriteMedicines, listRxTemplates, saveRxTemplate } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const DOCTOR = { roles: ["DOCTOR" as const, "SUPER_ADMIN" as const] };

export async function GET() {
  return meRoute(async (userId) => {
    const [templates, favourites] = await Promise.all([
      listRxTemplates(prisma, userId),
      favouriteMedicines(prisma, userId),
    ]);
    return { templates, favourites, advice: COMMON_ADVICE };
  }, DOCTOR);
}

/** `{ id?, name, items, notes? }` */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return saveRxTemplate(prisma, userId, {
        id: typeof b.id === "string" ? b.id : undefined,
        name: String(b.name ?? ""),
        items: b.items,
        notes: typeof b.notes === "string" ? b.notes : null,
      });
    },
    { ...DOCTOR, status: 201 },
  );
}
