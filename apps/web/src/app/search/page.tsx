import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listSpecialities } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { SearchClient } from "./search-client";

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const specialities = await listSpecialities(prisma);
  const tab = params.tab === "clinics" ? "clinics" : "doctors";

  return (
    <SearchClient
      specialities={specialities.map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
      }))}
      initialTab={tab}
    />
  );
}

export default function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <PageShell width="xl" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
