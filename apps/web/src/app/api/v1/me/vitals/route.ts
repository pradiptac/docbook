import { prisma } from "@docbook/database";
import { addVital, listVitals } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

export async function GET() {
  return meRoute(async (userId) => ({ vitals: await listVitals(prisma, userId) }));
}

/** `{ type, value, value2?, context?, note?, takenAt?, familyMemberId? }` */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      const s = (k: string) => (typeof b[k] === "string" && (b[k] as string).trim() ? (b[k] as string) : null);
      return addVital(prisma, userId, {
        type: String(b.type ?? ""),
        value: Number(b.value),
        value2: b.value2 == null || b.value2 === "" ? null : Number(b.value2),
        context: s("context"),
        note: s("note"),
        takenAt: s("takenAt"),
        familyMemberId: s("familyMemberId"),
      });
    },
    { status: 201 },
  );
}
