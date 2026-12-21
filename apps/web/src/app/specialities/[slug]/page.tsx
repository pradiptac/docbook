import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { MapPin, Stethoscope } from "lucide-react";
import { prisma } from "@docbook/database";
import { listDirectorySpecialities, searchDoctors, type DirectorySpeciality } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { JsonLdScript } from "@/components/seo/json-ld";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { itemListJsonLd } from "@/lib/structured-data";

/**
 * One indexable page per speciality: `/specialities/cardiology`. Links that used
 * to point at `/search?speciality=…` land here, and it links on to the
 * city × speciality pages, so crawlers reach every doctor through clean URLs.
 */
type Params = { params: Promise<{ slug: string }> };

async function loadSpeciality(slug: string) {
  const [catalogue, directory] = await Promise.all([
    prisma.speciality.findFirst({ where: { slug, isActive: true }, select: { name: true, slug: true } }).catch(() => null),
    listDirectorySpecialities(prisma).catch(() => [] as DirectorySpeciality[]),
  ]);
  if (!catalogue) return null;
  const listed = directory.find((d) => d.slug === slug);
  return { name: catalogue.name, slug: catalogue.slug, doctorCount: listed?.doctorCount ?? 0, cities: listed?.cities ?? [] };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const [spec, branding] = await Promise.all([loadSpeciality(slug), loadPlatformBranding()]);
  if (!spec) return { title: "Speciality not found", robots: { index: false, follow: true } };
  const path = `/specialities/${spec.slug}`;
  const title = `${spec.name} doctors in India`;
  const description = spec.cities.length
    ? `Book verified ${spec.name.toLowerCase()} doctors in ${spec.cities
        .slice(0, 3)
        .map((c) => c.city)
        .join(", ")} and more on ${branding.platformName}. See open slots and fees.`
    : `Book verified ${spec.name.toLowerCase()} doctors on ${branding.platformName}. See open slots and fees.`;
  return {
    title,
    description,
    alternates: { canonical: path },
    // No doctors yet: a thin page, kept out of the index until someone joins.
    robots: spec.doctorCount ? undefined : { index: false, follow: true },
    openGraph: { title, description, type: "website", url: path },
    twitter: { card: "summary_large_image", title, description },
  };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

async function Content({ params }: Params) {
  await connection();
  const { slug } = await params;
  const spec = await loadSpeciality(slug);
  if (!spec) notFound();
  const { results: doctors } = await searchDoctors(prisma, { speciality: spec.slug, limit: 12 }).catch(() => ({
    results: [] as Awaited<ReturnType<typeof searchDoctors>>["results"],
  }));
  const cities = [...spec.cities].sort((a, b) => b.count - a.count);
  const path = `/specialities/${spec.slug}`;

  return (
    <>
      <JsonLdScript
        data={itemListJsonLd(
          `${spec.name} doctors`,
          doctors.map((d) => ({ name: d.displayName ?? d.slug, path: `/doctor/${d.slug}` })),
        )}
      />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Specialities", path: "/specialities" },
          { name: spec.name, path },
        ]}
      />
      <DiscoveryHero
        eyebrow={
          <>
            <Stethoscope className="size-3.5" aria-hidden />
            Speciality
          </>
        }
        title={`${spec.name} doctors`}
        subtitle={
          spec.doctorCount
            ? `${plural(spec.doctorCount, "verified doctor")} ${cities.length === 1 ? `in ${cities[0]!.city}` : `across ${plural(cities.length, "city", "cities")}`}. Pick a city to see open slots.`
            : "Verified doctors appear here as they join."
        }
      >
        <Link href="/find-by-problem" className="uv-btn-secondary inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold">
          Find by problem
        </Link>
      </DiscoveryHero>

      {cities.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="spec-cities">
          <h2 id="spec-cities" className="font-sans text-lg font-semibold text-foreground">
            {spec.name} by city
          </h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {cities.map((c) => (
              <li key={`${c.state.slug}-${c.citySlug}`}>
                <Link
                  href={`/doctors/${c.citySlug}/${spec.slug}`}
                  className="flex min-h-12 items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors hover:border-brand/40"
                >
                  <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{c.city}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {doctors.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="spec-doctors">
          <h2 id="spec-doctors" className="font-sans text-lg font-semibold text-foreground">
            Doctors you can book
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((d) => (
              <li key={d.id} className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4">
                <Link href={`/doctor/${d.slug}`} className="font-medium text-foreground hover:text-brand">
                  {d.displayName ?? d.slug}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {d.specialities.map((s) => s.name).join(", ")}
                  {d.primaryLocation?.city ? ` · ${d.primaryLocation.city}` : ""}
                </p>
              </li>
            ))}
          </ul>
          <Link
            href={`/search?speciality=${encodeURIComponent(spec.slug)}`}
            className="w-fit text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Search all {spec.name.toLowerCase()} doctors
          </Link>
        </section>
      ) : null}
    </>
  );
}

export default function SpecialityPage(props: Params) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content {...props} />
      </Suspense>
    </PublicPage>
  );
}
