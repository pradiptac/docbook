import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  CHECK_SINCE_OPTIONS,
  CHECK_WHO_OPTIONS,
  EMERGENCY_NUMBER,
  RED_FLAGS,
  TELE_MANAS_NUMBER,
  getInstantConsultConfig,
  listActiveHealthConcerns,
  type PublicHealthConcern,
} from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { PublicPage } from "@/components/discovery/public-page";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { CheckClient, type CheckConcern } from "./check-client";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const branding = await loadPlatformBranding();
  const title = "Check what you need";
  const description = `Answer three short questions and see which kind of doctor to book on ${branding.platformName}. Not a diagnosis.`;
  return {
    title,
    description,
    alternates: { canonical: "/check" },
    openGraph: { title, description, type: "website", url: "/check" },
  };
}

async function Content() {
  await connection();
  const [concerns, consult] = await Promise.all([
    listActiveHealthConcerns(prisma).catch(() => [] as PublicHealthConcern[]),
    getInstantConsultConfig(prisma).catch(() => ({ enabled: false })),
  ]);
  const list: CheckConcern[] = concerns.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    hindiName: c.hindiName,
    kind: c.kind,
    keywords: c.keywords,
    sortOrder: c.sortOrder,
    icon: c.icon,
    speciality: c.speciality,
  }));
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Check what you need", path: "/check" },
        ]}
      />
      <CheckClient
        concerns={list}
        whoOptions={[...CHECK_WHO_OPTIONS]}
        sinceOptions={[...CHECK_SINCE_OPTIONS]}
        redFlags={RED_FLAGS.map((f) => ({ ...f }))}
        emergencyNumber={EMERGENCY_NUMBER}
        teleManasNumber={TELE_MANAS_NUMBER}
        consultEnabled={consult.enabled}
      />
    </>
  );
}

export default function CheckPage() {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content />
      </Suspense>
    </PublicPage>
  );
}
