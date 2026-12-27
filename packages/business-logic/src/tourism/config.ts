import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getSystemSetting } from "../settings/service";

/** Settings → Lab tests and reach. Off unless an admin saved exactly "true". */
export const TOURISM_ENABLED_KEY = "tourism.enabled";

export type TourismConfig = { enabled: boolean };

/** Anything but a saved "true" (missing, empty, malformed) means off. */
export async function getTourismConfig(
  db: PrismaClient,
): Promise<TourismConfig> {
  const { value } = await getSystemSetting(db, TOURISM_ENABLED_KEY);
  return { enabled: value === "true" };
}

/** While off, medical tourism looks like it does not exist. */
export async function assertTourismOn(db: PrismaClient): Promise<void> {
  if (!(await getTourismConfig(db)).enabled) {
    throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
  }
}
