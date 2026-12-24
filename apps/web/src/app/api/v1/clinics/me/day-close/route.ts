import { prisma } from "@docbook/database";
import { cashDay, closeDay } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The day's money: visits, desk entries (cash, UPI, card), online payments and the close. Query: `date`. */
export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date");
  return meRoute((userId) => cashDay(prisma, userId, date), {
    roles: ["CLINIC_OWNER", "CLINIC_STAFF"],
  });
}

/** Close the day. Body: `date`, `countedCashPaise`, `note` (needed when the count differs). */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => closeDay(prisma, userId, body), {
    roles: ["CLINIC_OWNER", "CLINIC_STAFF"],
  });
}
