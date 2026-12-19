import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getSeoPageByPath,
  listSpecialities,
  listSpokenLanguages,
} from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { cityFromPin, matchSpeciality } from "@/lib/search-query";
import {
  SearchClient,
  SearchResultsSkeleton,
} from "./search-client";
import { parseDoctorFilters } from "./doctor-filters";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const branding = await loadPlatformBranding();
  const seo = await getSeoPageByPath(prisma, "/search").catch(() => null);
  const title = seo?.title ?? "Find care";
  const description =
    seo?.description ??
    `Search approved doctors and clinics across India on ${branding.platformName}.`;
  return {
    title,
    description,
    alternates: { canonical: "/search" },
    robots: seo?.noIndex ? { index: false, follow: false } : undefined,
    openGraph: { title, description, type: "website", url: "/search" },
    twitter: { card: "summary_large_image", title, description },
  };
}

type SearchParams = Promise<{
  tab?: string;
  q?: string;
  city?: string;
  speciality?: string;
  available?: string;
  maxFeePaise?: string;
  minRating?: string;
  gender?: string;
  language?: string;
  video?: string;
}>;

async function Content({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const [rows, languageRows] = await Promise.all([
    listSpecialities(prisma),
    listSpokenLanguages(prisma).catch(() => []),
  ]);
  const languages = languageRows.map((l) => l.name);
  const specialities = rows.map((s) => ({ id: s.id, name: s.name, slug: s.slug }));
  const tab = params.tab === "clinics" ? "clinics" : "doctors";

  let q = params.q?.trim() ?? "";
  let speciality = params.speciality?.trim() ?? "";
  if (!speciality && q && tab === "doctors") {
    const hit = matchSpeciality(q, specialities);
    if (hit) {
      speciality = hit.slug;
      q = "";
    }
  }

  let city = params.city?.trim() ?? "";
  let pinCode: string | null = null;
  if (/^\d{6}$/.test(city)) {
    const resolved = cityFromPin(city);
    if (resolved) {
      city = resolved.city;
      pinCode = resolved.pinCode;
    }
  }

  return (
    <SearchClient
      specialities={specialities}
      initialTab={tab}
      initialQuery={q}
      initialCity={city}
      initialSpeciality={speciality}
      pinCode={pinCode}
      languages={languages}
      initialDoctorFilters={parseDoctorFilters(params)}
    />
  );
}

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#F6F7F8]">
      <PageShell width="xl" chrome="app">
        <Suspense fallback={<SearchResultsSkeleton />}>
          <Content searchParams={searchParams} />
        </Suspense>
      </PageShell>
    </div>
  );
}
