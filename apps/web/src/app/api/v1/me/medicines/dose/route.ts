import { prisma } from "@docbook/database";
import { AuthorizationError, logDose } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/**
 * `{ reminderId, slot: "08:00", status: "taken" | "skipped" | "undo", at? }`.
 * Plan H3: `at` is when the dose was marked on a phone without signal, so a
 * dose sent later still counts for the day it was taken (up to 3 days back).
 */
export async function POST(request: Request) {
  return meRoute(async (userId) => {
    const b = await readJson(request);
    const status = String(b.status ?? "");
    if (status !== "taken" && status !== "skipped" && status !== "undo") {
      throw new AuthorizationError("VALIDATION_ERROR", "Unknown dose status.", 400);
    }
    let when = new Date();
    if (b.at != null) {
      const at = new Date(String(b.at));
      const age = when.getTime() - at.getTime();
      if (Number.isNaN(at.getTime()) || age < -5 * 60_000 || age > 3 * 86_400_000) {
        throw new AuthorizationError("VALIDATION_ERROR", "This dose is too old to record.", 400);
      }
      if (age > 0) when = at;
    }
    return logDose(prisma, userId, { reminderId: String(b.reminderId ?? ""), slot: String(b.slot ?? ""), status }, when);
  });
}
