import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "./service";

export type AnalyticsConfig = {
  /** GA4 measurement ID (G-…), or null when Google Analytics is off. */
  ga4MeasurementId: string | null;
  /** Meta (Facebook) Pixel ID, or null when the pixel is off. */
  metaPixelId: string | null;
};

const GA4 = /^G-[A-Z0-9]{4,16}$/;
const PIXEL = /^\d{10,20}$/;

/**
 * Tracking IDs from Admin → Settings → Analytics. Only well-formed IDs are
 * returned, because they are written into a script tag on public pages.
 */
export async function getAnalyticsConfig(db: PrismaClient): Promise<AnalyticsConfig> {
  const [ga, pixel] = await Promise.all([
    getSystemSetting(db, "analytics.ga4_measurement_id", "NEXT_PUBLIC_GA4_ID"),
    getSystemSetting(db, "analytics.meta_pixel_id", "NEXT_PUBLIC_META_PIXEL_ID"),
  ]);
  const g = ga.value?.trim().toUpperCase() ?? "";
  const p = pixel.value?.trim() ?? "";
  return { ga4MeasurementId: GA4.test(g) ? g : null, metaPixelId: PIXEL.test(p) ? p : null };
}
