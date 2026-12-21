import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getAnalyticsConfig, getFirstPartyConfig } from "@docbook/business-logic";
import { STATIC_SIBLINGS } from "@docbook/business-logic/route-exists";
import { AnalyticsScripts } from "./analytics-scripts";

/** Reads the tracking IDs (Admin → Settings → Analytics); renders nothing when both are empty. */
export async function AnalyticsLoader() {
  await connection();
  const [config, own] = await Promise.all([
    getAnalyticsConfig(prisma).catch(() => null),
    getFirstPartyConfig(prisma).catch(() => null),
  ]);
  const firstParty = own?.enabled ?? false;
  if (!firstParty && (!config || (!config.ga4MeasurementId && !config.metaPixelId))) return null;
  return (
    <AnalyticsScripts
      ga4MeasurementId={config?.ga4MeasurementId ?? null}
      metaPixelId={config?.metaPixelId ?? null}
      firstParty={firstParty}
      portalSiblings={{ doctor: STATIC_SIBLINGS.doctor ?? [], clinic: STATIC_SIBLINGS.clinic ?? [] }}
    />
  );
}
