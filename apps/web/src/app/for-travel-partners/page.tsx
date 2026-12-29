import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import { getTourismConfig, getTourismPartnerTypes } from "@docbook/business-logic";
import { PublicPage } from "@/components/discovery/public-page";
import { TravelPartnerLanding } from "@/components/marketing/travel-partner-landing";

export const metadata: Metadata = {
  title: "For travel partners: hotels, transport, travel agents and local help",
  description: "Hotels, drivers, travel agents, interpreters and local helpers can apply to serve patients who travel for care.",
  alternates: { canonical: "/for-travel-partners" },
};

/** Public only while medical tourism is on, like every other travel page. */
async function Content() {
  await connection();
  const [config, types] = await Promise.all([getTourismConfig(prisma), getTourismPartnerTypes(prisma)]);
  if (!config.enabled) notFound();
  return <TravelPartnerLanding types={types} />;
}

export default function ForTravelPartnersPage() {
  return (
    <PublicPage>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </PublicPage>
  );
}
