import { prisma } from "@docbook/database";
import { AuthorizationError, logDose } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** `{ reminderId, slot: "08:00", status: "taken" | "skipped" | "undo" }` */
export async function POST(request: Request) {
  return meRoute(async (userId) => {
    const b = await readJson(request);
    const status = String(b.status ?? "");
    if (status !== "taken" && status !== "skipped" && status !== "undo") {
      throw new AuthorizationError("VALIDATION_ERROR", "Unknown dose status.", 400);
    }
    return logDose(prisma, userId, { reminderId: String(b.reminderId ?? ""), slot: String(b.slot ?? ""), status });
  });
}
