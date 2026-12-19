import { prisma } from "@docbook/database";
import { rosterWeek, saveShift } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

export async function GET(request: Request) {
  const week = new URL(request.url).searchParams.get("week") ?? undefined;
  return meRoute((userId) => rosterWeek(prisma, userId, week), { roles: ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"] });
}

/** Create or update a shift: `{ id?, staffUserId, date, startMin, endMin, branchId?, counterId?, note? }` */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return saveShift(prisma, userId, {
        id: typeof b.id === "string" ? b.id : null,
        staffUserId: String(b.staffUserId ?? ""),
        date: String(b.date ?? ""),
        startMin: Number(b.startMin),
        endMin: Number(b.endMin),
        branchId: typeof b.branchId === "string" ? b.branchId : null,
        counterId: typeof b.counterId === "string" ? b.counterId : null,
        note: typeof b.note === "string" ? b.note : null,
      });
    },
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
