import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getAnalyticsConfig } from "@docbook/business-logic";
import { STATIC_SIBLINGS } from "@docbook/business-logic/route-exists";
import { AnalyticsScripts } from "./analytics-scripts";

/** Reads the tracking IDs (Admin → Settings → Analytics); renders nothing when both are empty. */
export async function AnalyticsLoader() {
  await connection();
  const config = await getAnalyticsConfig(prisma).catch(() => null);
  if (!config || (!config.ga4MeasurementId && !config.metaPixelId)) return null;
  return (
    <AnalyticsScripts
      ga4MeasurementId={config.ga4MeasurementId}
      metaPixelId={config.metaPixelId}
      portalSiblings={{ doctor: STATIC_SIBLINGS.doctor ?? [], clinic: STATIC_SIBLINGS.clinic ?? [] }}
    />
  );
}
