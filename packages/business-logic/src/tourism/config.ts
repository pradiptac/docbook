import type { PrismaClient, TourismPartnerType } from "@docbook/database";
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

/** Travel businesses that can apply. The order is the one people see. */
export const TOURISM_PARTNER_TYPES = [
  "TRAVEL_AGENT",
  "HOTEL",
  "TRANSPORT",
  "LOCAL_HELPER",
  "INTERPRETER",
] as const satisfies readonly TourismPartnerType[];

/** "tourism.partner_hotel" and so on. */
export const tourismPartnerTypeKey = (type: TourismPartnerType) =>
  `tourism.partner_${type.toLowerCase()}`;

/** The types that take applications now: all but those an admin saved as "false". */
export async function getTourismPartnerTypes(
  db: PrismaClient,
): Promise<TourismPartnerType[]> {
  const values = await Promise.all(
    TOURISM_PARTNER_TYPES.map((t) =>
      getSystemSetting(db, tourismPartnerTypeKey(t)),
    ),
  );
  return TOURISM_PARTNER_TYPES.filter((_, i) => values[i]!.value !== "false");
}
