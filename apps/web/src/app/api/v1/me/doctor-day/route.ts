import { prisma } from "@docbook/database";
import { AuthorizationError, getRunningLate, quickBlock, setRunningLate, type QuickBlockPreset } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const PRESETS: QuickBlockPreset[] = ["rest_of_today", "today", "tomorrow", "next_7_days"];

/** Doctor's current "running late" notice: `{ runningLate: { minutes, until } }`. */
export async function GET() {
  return meRoute(
    async (userId) => ({ runningLate: await getRunningLate(prisma, userId) }),
    { roles: ["DOCTOR", "SUPER_ADMIN"] },
  );
}

/**
 * Doctor's day controls.
 * `{ action: "late", minutes: 30 | null }` or `{ action: "block", preset, reason }`.
 */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      if (b.action === "late") {
        return setRunningLate(prisma, userId, b.minutes == null ? null : Number(b.minutes));
      }
      if (b.action === "block" && PRESETS.includes(b.preset as QuickBlockPreset)) {
        return quickBlock(prisma, userId, b.preset as QuickBlockPreset, typeof b.reason === "string" ? b.reason : null);
      }
      throw new AuthorizationError("VALIDATION_ERROR", "Unknown action.", 400);
    },
    { roles: ["DOCTOR", "SUPER_ADMIN"] },
  );
}
