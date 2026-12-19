import { prisma } from "@docbook/database";
import { AuthorizationError, changeAffectedVisits, listAffectedVisits } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Upcoming visits (14 days) that fall in time the signed-in doctor blocked or a running break. */
export async function GET() {
  return meRoute(async (userId) => ({ visits: await listAffectedVisits(prisma, userId) }), { roles: ["DOCTOR", "SUPER_ADMIN"] });
}

/**
 * Bulk change: `{ action: "move_next" | "cancel", ids: string[], note? }`.
 * move_next = next free time for each; cancel = cancel with a full refund. Patients are told.
 */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      if (b.action !== "move_next" && b.action !== "cancel") {
        throw new AuthorizationError("VALIDATION_ERROR", "Unknown action.", 400);
      }
      return changeAffectedVisits(prisma, userId, {
        action: b.action,
        ids: Array.isArray(b.ids) ? (b.ids as unknown[]).filter((x): x is string => typeof x === "string") : [],
        note: typeof b.note === "string" ? b.note : null,
      });
    },
    { roles: ["DOCTOR", "CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"] },
  );
}
