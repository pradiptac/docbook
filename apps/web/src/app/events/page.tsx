import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PublicPage } from "@/components/discovery/public-page";
import { EventsListing } from "@/components/events/events-listing";

export const metadata: Metadata = {
  title: "Health camps, talks and classes near you",
  description:
    "Free health check-up camps, health talks and class series like antenatal and diabetes classes, run by doctors and clinics. Book a place online.",
  alternates: { canonical: "/events" },
};

type Search = Promise<{ kind?: string; topic?: string }>;

async function Content({ searchParams }: { searchParams: Search }) {
  await connection();
  const sp = await searchParams;
  return (
    <EventsListing
      citySlug={null}
      kind={sp.kind ?? null}
      topic={sp.topic ?? null}
    />
  );
}

export default function EventsPage({ searchParams }: { searchParams: Search }) {
  return (
    <PublicPage>
      <Suspense
        fallback={
          <div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
