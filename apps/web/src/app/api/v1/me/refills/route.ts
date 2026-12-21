import { prisma } from "@docbook/database";
import { requestRefill } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** `{ reminderId, note? }`: ask the prescribing doctor to renew a medicine. One open request per medicine. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return requestRefill(prisma, userId, {
        reminderId: String(b.reminderId ?? ""),
        note: typeof b.note === "string" ? b.note : null,
      });
    },
    { status: 201 },
  );
}
