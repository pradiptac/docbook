import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "../settings/service";

/**
 * The name fixed SMS texts were first written with. Indian operators can block
 * an SMS whose wording differs from its registered DLT template, so it stays
 * until an admin sets `sms.brand_name` once the new wording is approved.
 */
export const DEFAULT_SMS_BRAND = "Docbook";

export async function getSmsBrand(db: PrismaClient): Promise<string> {
  const setting = await getSystemSetting(db, "sms.brand_name");
  return setting.value?.trim() || DEFAULT_SMS_BRAND;
}
