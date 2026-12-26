import { prisma } from "@docbook/database";
import { myQuit, updateMyQuit } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan N1: the quit-tobacco plan, today's tick, tobacco-free days, money saved, the last 14 days and the recovery timeline. */
export async function GET() {
  return meRoute(async (userId) => myQuit(prisma, userId), {
    roles: ["PATIENT"],
  });
}

/** Plan N1: `{ action: "setup", products, perDay, costPerDay, quitDate, reasons }`, `{ action: "day", day?, status: "free" | "slip" | "used", cravings?, triggers?, note? }`, `{ action: "settings", familyNotes?, slipAlerts? }`, `{ action: "restart", quitDate }` or `{ action: "end" }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => updateMyQuit(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
