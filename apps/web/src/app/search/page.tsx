import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listSpecialities } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { cityFromPin, matchSpeciality } from "@/lib/search-query";
import { SearchClient, SearchResultsSkeleton } from "./search-client";

type SearchParams = Promise<{
  tab?: string;
  q?: string;
  city?: string;
  speciality?: string;
}>;

async function Content({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const rows = await listSpecialities(prisma);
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
