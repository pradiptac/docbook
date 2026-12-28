import type {
  PrismaClient,
  TourismPartnerType,
} from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getSystemSetting } from "../settings/service";
import { TOURISM_FEE_KEYS, validateTourismFeeSetting } from "./fee-settings";
import {
  readPilotCities,
  TOURISM_PILOT_KEYS,
  validateTourismPilotSetting,
} from "./pilot-settings";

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

export type TourismIntake = {
  /** Null: every city is open. */
  cities: string[] | null;
  /** Null: no limit. 0: no new requests for now. */
  maxOpenCases: number | null;
};

/** What new requests are limited to. Requests that exist are never touched. */
export async function getTourismIntake(
  db: PrismaClient,
): Promise<TourismIntake> {
  const [cities, max] = await Promise.all([
    getSystemSetting(db, TOURISM_PILOT_KEYS.cities),
    getSystemSetting(db, TOURISM_PILOT_KEYS.maxOpenCases),
  ]);
  const list = readPilotCities(cities.value);
  const limit = max.value?.trim();
  return {
    cities: list.length ? list : null,
    maxOpenCases:
      limit &&
      validateTourismPilotSetting(TOURISM_PILOT_KEYS.maxOpenCases, limit) ===
        null
        ? Number(limit)
        : null,
  };
}

export const isTourismCityOpen = (intake: TourismIntake, city: string) =>
  intake.cities === null ||
  intake.cities.some((c) => c.toLowerCase() === city.trim().toLowerCase());

export type TourismFeeConfig = {
  amountPaise: number;
  gstRateBps: number;
  gstIncluded: boolean;
  refundNewPct: number;
  refundPlanningPct: number;
  refundConfirmedPct: number;
};

/**
 * Null unless the amount, the GST rate and all three refund shares are
 * saved and valid. Then nobody is asked to pay.
 */
export async function getTourismFeeConfig(
  db: PrismaClient,
): Promise<TourismFeeConfig | null> {
  const read = async (key: string) => {
    const value = (await getSystemSetting(db, key)).value?.trim();
    return value && validateTourismFeeSetting(key, value) === null
      ? value
      : null;
  };
  const K = TOURISM_FEE_KEYS;
  const [amount, rate, included, fresh, planning, confirmed] =
    await Promise.all(
      [
        K.amount,
        K.gstRate,
        K.gstIncluded,
        K.refundNew,
        K.refundPlanning,
        K.refundConfirmed,
      ].map(read),
    );
  if (!amount || !rate || !fresh || !planning || !confirmed) return null;
  return {
    amountPaise: Math.round(Number(amount) * 100),
    gstRateBps: Number(rate) * 100,
    // Not chosen: the amount shown in Settings is all the patient pays.
    gstIncluded: included !== "false",
    refundNewPct: Number(fresh),
    refundPlanningPct: Number(planning),
    refundConfirmedPct: Number(confirmed),
  };
}
