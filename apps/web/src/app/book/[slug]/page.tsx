import type { Metadata } from "next";
import { TrackOnMount } from "@/components/analytics/track-on-mount";
import { Suspense } from "react";
import { followOldSlug } from "@/lib/slug-redirect";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { ShieldCheck } from "lucide-react";
import {
  bookingPriceInfo,
  findPolicyAcceptedByDoctor,
  getPublicDoctorBySlug,
  listDoctorBookingContexts,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { BookClient, BookSkeleton } from "./book-client";

export const metadata: Metadata = { title: "Book a visit", robots: { index: false, follow: true } };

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
    src?: string;
    ref?: string;
    for?: string;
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
    const qs = new URLSearchParams(
      Object.entries(query).filter((e): e is [string, string] => typeof e[1] === "string"),
    ).toString();
    await followOldSlug("doctor", slug, (s) => `/book/${s}${qs ? `?${qs}` : ""}`);
    notFound();
  }

  if (
    contexts.locations.length === 0 &&
    contexts.associations.length === 0
  ) {
    notFound();
  }

  const [ctx, profile] = await Promise.all([
    getCurrentUserContext(),
    getPublicDoctorBySlug(prisma, slug).catch(() => null),
  ]);
  const modality =
    query.modality === "TELEMEDICINE"
      ? "TELEMEDICINE"
      : query.modality === "HOME_VISIT"
        ? "HOME_VISIT"
        : "IN_PERSON";
  const priceInfo = await bookingPriceInfo(prisma, contexts.doctor.id, contexts, ctx?.me.user.id ?? null).catch(() => null);
  const acceptedPolicy =
    ctx && profile
      ? await findPolicyAcceptedByDoctor(prisma, ctx.me.user.id, profile.id).catch(() => null)
      : null;

  return (
    <>
    <TrackOnMount name="book_start" props={{ slug: contexts.doctor.slug }} />
    {acceptedPolicy ? (
      <p className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-hue-mint-soft px-3 py-1 text-sm font-medium text-hue-mint">
        <ShieldCheck className="size-4" aria-hidden />
        Accepts your {acceptedPolicy.insurerName} policy
      </p>
    ) : null}
    <BookClient
      slug={contexts.doctor.slug}
      doctorName={contexts.doctor.displayName ?? contexts.doctor.slug}
      doctorSummary={{
        specialities:
          profile?.specialities.map((s) => s.speciality.name).join(", ") || null,
        yearsExperience: profile?.yearsExperience ?? null,
        feePaise: contexts.doctor.consultationFeePaise,
        photoUrl: profile?.photoObjectKey
          ? `/api/v1/doctors/${encodeURIComponent(contexts.doctor.slug)}/photo`
          : null,
        averageRating: profile?.averageRating ?? null,
        reviewCount: profile?.reviewCount ?? 0,
      }}
      offersTelemedicine={contexts.doctor.offersTelemedicine}
      homeVisit={
        contexts.doctor.offersHomeVisits
          ? { feePaise: contexts.doctor.homeVisitFeePaise, pincodes: contexts.doctor.homeVisitPincodes }
          : null
      }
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
      priceInfo={priceInfo}
      initialForLinkId={query.for && /^[a-z0-9]{10,40}$/.test(query.for) ? query.for : null}
      channel={query.src === "embed" ? { channel: "embed", ref: query.ref?.toLowerCase().replace(/[^a-z0-9.-]/g, "").slice(0, 253) || null } : null}
    />
    </>
  );
}

export default function BookPage({ params, searchParams }: Props) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[var(--db-canvas,#F6F7F8)]">
      <PageShell width="xl" chrome="app" title="Book" backHref="/search">
        <Suspense fallback={<BookSkeleton />}>
          <Content params={params} searchParams={searchParams} />
        </Suspense>
      </PageShell>
    </div>
  );
}
