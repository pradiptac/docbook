import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { MapPin } from "lucide-react";
import { prisma } from "@docbook/database";
import { listDirectoryCities, type CityHubSummary } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { DirectoryFilter } from "@/components/discovery/directory-filter";
import { PublicPage } from "@/components/discovery/public-page";
import { JsonLdScript } from "@/components/seo/json-ld";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { itemListJsonLd } from "@/lib/structured-data";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const branding = await loadPlatformBranding();
  const title = "Find doctors by city";
  const description = `Every city with verified doctors and clinics on ${branding.platformName}, with counts per city.`;
  return {
    title,
    description,
    alternates: { canonical: "/cities" },
    openGraph: { title, description, type: "website", url: "/cities" },
  };
}

const hubPath = (c: CityHubSummary) => `/india/${c.state.slug}/${c.citySlug}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

async function Content() {
  await connection();
  const cities = await listDirectoryCities(prisma).catch(() => [] as CityHubSummary[]);
  const doctors = cities.reduce((n, c) => n + c.doctorCount, 0);
  const states = new Set(cities.map((c) => c.state.slug)).size;
  const sorted = [...cities].sort((a, b) => a.state.name.localeCompare(b.state.name) || a.city.localeCompare(b.city));

  return (
    <>
      <JsonLdScript data={itemListJsonLd("Cities", cities.map((c) => ({ name: c.city, path: hubPath(c) })))} />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Cities", path: "/cities" },
        ]}
      />
      <DiscoveryHero art="map"
        eyebrow={
          <>
            <MapPin className="size-3.5" aria-hidden />
            Directory
          </>
        }
        title="Find doctors by city"
        subtitle={
          cities.length
            ? `${plural(cities.length, "city", "cities")} across ${plural(states, "state")}. Counts include verified doctors and clinics only.`
            : "Cities appear here as verified doctors and clinics join."
        }
      >
        {cities.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Most doctors">
            {cities.slice(0, 6).map((c) => (
              <li key={hubPath(c)}>
                <Link
                  href={hubPath(c)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-background px-3.5 text-sm font-medium text-foreground hover:border-brand/40 hover:text-brand"
                >
                  {c.city}
                  <span className="text-xs text-muted-foreground">{c.doctorCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </DiscoveryHero>

      <DirectoryFilter
        label="Filter cities"
        placeholder="Type a city or state…"
        emptyText="No city matches that. Try another spelling."
        icon={<MapPin className="size-4" aria-hidden />}
        items={sorted.map((c) => ({
          key: hubPath(c),
          title: c.city,
          href: hubPath(c),
          group: c.state.name,
          meta: [plural(c.doctorCount, "doctor"), c.clinicCount ? plural(c.clinicCount, "clinic") : null]
            .filter(Boolean)
            .join(" · "),
        }))}
      />
      <p className="text-sm text-muted-foreground">
        {doctors > 0 ? "Looking for a kind of doctor instead? " : null}
        <Link href="/specialities" className="font-medium text-brand underline-offset-4 hover:underline">
          Browse by speciality
        </Link>
        {" · "}
        <Link href="/find-by-problem" className="font-medium text-brand underline-offset-4 hover:underline">
          Find by problem
        </Link>
      </p>
    </>
  );
}

export default function CitiesPage() {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content />
      </Suspense>
    </PublicPage>
  );
}
