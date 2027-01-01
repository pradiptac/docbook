import { prisma } from "@docbook/database";
import { activityView, deleteActivityDay, saveActivityDay } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const roles = { roles: ["PATIENT" as const] };
const query = (request: Request) => Object.fromEntries(new URL(request.url).searchParams);

/** Steps, workouts and readings for `?days=7|30|90`, for the account holder or `?member=`. 404 while the health tracker is off. */
export async function GET(request: Request) {
  const q = query(request);
  return meRoute((userId) => activityView(prisma, userId, q), roles);
}

/** Save a day's totals: `{ date, steps?, distanceKm?, calories?, member? }`. Replaces that day. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => saveActivityDay(prisma, userId, await readJson(request)), roles);
}

/** Remove a day's totals: `?date=&member=`. */
export async function DELETE(request: Request) {
  const q = query(request);
  return meRoute((userId) => deleteActivityDay(prisma, userId, q), roles);
}
