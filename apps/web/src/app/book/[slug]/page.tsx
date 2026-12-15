import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import { getPublicDoctorBySlug } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { BookClient } from "./book-client";

type Props = { params: Promise<{ slug: string }> };

async function Content({ params }: Props) {
  const { slug } = await params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) notFound();

  const ctx = await getCurrentUserContext();
  const primary =
    doctor.locations.find((l) => l.isPrimary) ?? doctor.locations[0] ?? null;

  return (
    <BookClient
      slug={doctor.slug}
      doctorName={doctor.displayName ?? doctor.slug}
      locationId={primary?.id ?? null}
      isAuthed={Boolean(ctx)}
    />
  );
}

export default function BookPage({ params }: Props) {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
