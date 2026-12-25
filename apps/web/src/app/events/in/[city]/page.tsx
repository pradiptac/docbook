import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  healthEventCityExists,
  publicHealthEvents,
} from "@docbook/business-logic";
import { PublicPage } from "@/components/discovery/public-page";
import { EventsListing } from "@/components/events/events-listing";

type Params = Promise<{ city: string }>;
type Search = Promise<{ kind?: string; topic?: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  await connection();
  const { city } = await params;
  const data = await publicHealthEvents(prisma, { city }).catch(() => null);
  const name = data?.city;
  if (!name) return { title: "No events found", robots: { index: false } };
  return {
    title: `Health camps and classes in ${name}`,
    description: `Upcoming free health camps, health talks and classes in ${name}, run by doctors and clinics. Book a place online.`,
    alternates: { canonical: `/events/in/${city}` },
  };
}

async function Content({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  await connection();
  const [{ city }, sp] = await Promise.all([params, searchParams]);
  const slug = city.toLowerCase();
  if (!(await healthEventCityExists(prisma, slug))) notFound();
  return (
    <EventsListing
      citySlug={slug}
      kind={sp.kind ?? null}
      topic={sp.topic ?? null}
    />
  );
}

export default function EventsCityPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  return (
    <PublicPage>
      <Suspense
        fallback={
          <div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />
        }
      >
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
