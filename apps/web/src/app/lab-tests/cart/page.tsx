import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import { getLabsConfig } from "@docbook/business-logic";
import { PublicPage } from "@/components/discovery/public-page";
import { getTranslator } from "@/lib/i18n/server-t";
import { LabCartClient } from "./cart-client";

export const metadata: Metadata = { title: "Lab test cart", robots: { index: false } };

async function Content() {
  await connection();
  const [config, { t }] = await Promise.all([getLabsConfig(prisma), getTranslator()]);
  if (!config.labsEnabled) notFound();
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{t("labs.cartTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("labs.cartIntro")}</p>
      </div>
      <LabCartClient />
    </div>
  );
}

export default function LabCartPage() {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[50vh] rounded-3xl" aria-hidden />}>
        <Content />
      </Suspense>
    </PublicPage>
  );
}
