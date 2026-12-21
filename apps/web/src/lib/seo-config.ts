import { cache } from "react";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getSeoConfig, type SeoConfig } from "@docbook/business-logic";

const EMPTY: SeoConfig = {
  titleTemplate: null,
  defaultDescription: null,
  keywords: [],
  twitterHandle: null,
  verification: { google: null, bing: null, yandex: null },
  noindexSite: false,
  extraDisallow: [],
  indexNowKey: null,
  org: { legalName: null, logoUrl: null, sameAs: [], phone: null, email: null, address: null },
  homeFaq: [],
  speakable: true,
  medicalReviewNote: null,
  aiCrawlers: "allow",
  llmsEnabled: true,
  llmsSummary: null,
};

/** Request-scoped SEO, AEO and GEO settings (Admin → Settings → SEO). */
export const loadSeoConfig = cache(async (): Promise<SeoConfig> => {
  await connection();
  try {
    return await getSeoConfig(prisma);
  } catch {
    return EMPTY;
  }
});
