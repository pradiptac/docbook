import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getSeoPageByPath,
  listActiveHealthConcerns,
  listInsuranceProviders,
  listMyInsurers,
  listSpecialities,
  listSpokenLanguages,
  matchHealthConcern,
  specialistNoun,
  type PublicHealthConcern,
} from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { getCurrentUserContext } from "@/lib/session";
import { cityFromPin, matchSpeciality } from "@/lib/search-query";
import {
  SearchClient,
  SearchResultsSkeleton,
  type SearchConcern,
} from "./search-client";
import { parseDoctorFilters } from "./doctor-filters";

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  await connection();
  // Filtered result lists are thin, near-duplicate pages: keep them out of the
  // index but let crawlers follow through to doctor and clinic pages.
  const filtered = Object.values(await searchParams).some((v) => v != null && v !== "");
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
    robots: seo?.noIndex
      ? { index: false, follow: false }
      : filtered
        ? { index: false, follow: true }
        : undefined,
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
  homeVisit?: string;
  concern?: string;
  insurer?: string;
}>;

async function Content({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const [rows, languageRows, concerns, insurerRows, ctx] = await Promise.all([
    listSpecialities(prisma),
    listSpokenLanguages(prisma).catch(() => []),
    listActiveHealthConcerns(prisma).catch(() => [] as PublicHealthConcern[]),
    listInsuranceProviders(prisma, { activeOnly: true }).catch(() => []),
    getCurrentUserContext().catch(() => null),
  ]);
  const insurers = insurerRows.map((i) => ({ id: i.id, name: i.name }));
  const myInsurers = ctx
    ? await listMyInsurers(prisma, ctx.session.user.id).catch(() => [])
    : [];
  const languages = languageRows.map((l) => l.name);
  const specialities = rows.map((s) => ({ id: s.id, name: s.name, slug: s.slug }));
  const tab = params.tab === "clinics" ? "clinics" : "doctors";

  let q = params.q?.trim() ?? "";
  let speciality = params.speciality?.trim() ?? "";
  let concern: PublicHealthConcern | null = params.concern
    ? (concerns.find((c) => c.slug === params.concern) ?? null)
    : null;
  if (concern && !speciality) speciality = concern.speciality.slug;
  if (!speciality && q && tab === "doctors") {
    const hit = matchSpeciality(q, specialities);
    if (hit) {
      speciality = hit.slug;
      q = "";
    } else {
      // Symptom words in English, Hindi or Hinglish ("daant dard").
      const fromWords = matchHealthConcern(q, concerns);
      if (fromWords) {
        concern = fromWords;
        speciality = fromWords.speciality.slug;
        q = "";
      }
    }
  }
  const initialConcern: SearchConcern | null =
    concern && concern.speciality.slug === speciality
      ? {
          slug: concern.slug,
          label: concern.name.charAt(0).toLowerCase() + concern.name.slice(1),
          noun: specialistNoun(concern.speciality.slug, concern.speciality.name),
          speciality: concern.speciality.slug,
        }
      : null;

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
      initialConcern={initialConcern}
      insurers={insurers}
      myInsurers={myInsurers}
    />
  );
}

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="db-app-wash flex min-h-full flex-1 flex-col">
      <PageShell width="xl" chrome="app">
        <Suspense fallback={<SearchResultsSkeleton />}>
          <Content searchParams={searchParams} />
        </Suspense>
      </PageShell>
    </div>
  );
}
