import { ShieldCheck } from "lucide-react";
import { prisma } from "@docbook/database";
import { listMyLiveTourismConsents } from "@docbook/business-logic";
import { getTranslator } from "@/lib/i18n/server-t";
import { ConsentList } from "./consent-list";
import { TourismCard } from "./parts";

/**
 * Travel care sharing that still runs, on the health record page. It does not
 * look at the medical tourism switch, so a patient can always see it and stop
 * it. Nothing at all for everyone else.
 */
export async function LiveSharingCard({ userId }: { userId: string }) {
  const consents = await listMyLiveTourismConsents(prisma, userId).catch((error) => {
    // The health record itself must still open.
    console.error("[tourism] live consents not loaded", error);
    return [];
  });
  if (!consents.length) return null;
  const { t } = await getTranslator();
  return (
    <TourismCard icon={ShieldCheck} hue="teal" title={t("tourism.consent.liveTitle")} hint={t("tourism.consent.liveHint")}>
      <ConsentList consents={consents} />
    </TourismCard>
  );
}
