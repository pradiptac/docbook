import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listDoctorBookingContexts } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { BookClient } from "./book-client";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    associationId?: string;
    locationId?: string;
    date?: string;
    startsAt?: string;
    modality?: string;
    from?: string;
    waitlistId?: string;
  }>;
};

async function Content({ params, searchParams }: Props) {
  await connection();
  const { slug } = await params;
  const query = await searchParams;
  let contexts;
  try {
    contexts = await listDoctorBookingContexts(prisma, slug);
  } catch {
    notFound();
  }

  if (
    contexts.locations.length === 0 &&
    contexts.associations.length === 0
  ) {
    notFound();
  }

  const ctx = await getCurrentUserContext();
  const modality =
    query.modality === "TELEMEDICINE" ? "TELEMEDICINE" : "IN_PERSON";

  return (
    <BookClient
      slug={contexts.doctor.slug}
      doctorName={contexts.doctor.displayName ?? contexts.doctor.slug}
      offersTelemedicine={contexts.doctor.offersTelemedicine}
      contexts={{
        locations: contexts.locations,
        associations: contexts.associations,
      }}
      isAuthed={Boolean(ctx)}
      initialAssociationId={query.associationId ?? null}
      initialLocationId={query.locationId ?? null}
      initialDate={query.date ?? null}
      initialStartsAt={query.startsAt ?? null}
      initialModality={modality}
      fromWaitlist={query.from === "waitlist"}
      waitlistId={query.waitlistId ?? null}
    />
  );
}

export default function BookPage({ params, searchParams }: Props) {
  return (
    <PageShell width="lg" chrome="app" title="Book" backHref="/search">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
