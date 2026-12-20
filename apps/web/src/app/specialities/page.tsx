import { Suspense } from "react";
import { MedicalSpot, SPOT_FOR_SPECIALITY } from "@/components/illustrations/medical-spots";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Stethoscope } from "lucide-react";
import { prisma } from "@docbook/database";
import { listDirectorySpecialities, type DirectorySpeciality } from "@docbook/business-logic";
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
  const title = "Browse doctors by speciality";
  const description = `All specialities with verified doctors on ${branding.platformName}, from general physicians to dentists.`;
  return {
    title,
    description,
    alternates: { canonical: "/specialities" },
    openGraph: { title, description, type: "website", url: "/specialities" },
  };
}

const searchPath = (s: DirectorySpeciality) => `/search?speciality=${encodeURIComponent(s.slug)}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

async function Content() {
  await connection();
  const specialities = await listDirectorySpecialities(prisma).catch(() => [] as DirectorySpeciality[]);
  const sorted = [...specialities].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <JsonLdScript
        data={itemListJsonLd(
          "Specialities",
          specialities.map((s) => ({ name: s.name, path: searchPath(s) })),
        )}
      />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Specialities", path: "/specialities" },
        ]}
      />
      <DiscoveryHero motion="heartbeat"
        eyebrow={
          <>
            <Stethoscope className="size-3.5" aria-hidden />
            Directory
          </>
        }
        title="Browse by speciality"
        subtitle={
          specialities.length
            ? `${plural(specialities.length, "speciality", "specialities")} with verified doctors. Not sure which one you need? Start from the problem instead.`
            : "Specialities appear here as verified doctors join."
        }
      >
        <Link href="/find-by-problem" className="uv-btn-secondary inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold">
          Find by problem
        </Link>
      </DiscoveryHero>

      <DirectoryFilter
        label="Filter specialities"
        placeholder="Type a speciality, e.g. dentist…"
        emptyText="No speciality matches that. Try the problem finder."
        icon={<Stethoscope className="size-4" aria-hidden />}
        items={sorted.map((s) => ({
          key: s.slug,
          title: s.name,
          href: searchPath(s),
          visual: <MedicalSpot name={SPOT_FOR_SPECIALITY[s.slug] ?? "stethoscope"} className="size-11" />,
          terms: s.slug,
          meta: [
            plural(s.doctorCount, "doctor"),
            s.cities.length === 1 ? `in ${s.cities[0]!.city}` : `in ${s.cities.length} cities`,
          ].join(" · "),
        }))}
      />
      {sorted.some((s) => s.cities.length) ? (
        <section className="flex flex-col gap-3" aria-labelledby="top-pages">
          <h2 id="top-pages" className="font-sans text-lg font-semibold text-foreground">
            Popular in cities
          </h2>
          <ul className="flex flex-wrap gap-2">
            {specialities
              .flatMap((s) => s.cities.slice(0, 3).map((c) => ({ s, c })))
              .sort((a, b) => b.c.count - a.c.count)
              .slice(0, 18)
              .map(({ s, c }) => (
                <li key={`${s.slug}-${c.state.slug}-${c.citySlug}`}>
                  <Link
                    href={`/doctors/${c.citySlug}/${s.slug}`}
                    className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3.5 text-sm text-foreground hover:border-brand/40 hover:text-brand"
                  >
                    {s.name} in {c.city}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export default function SpecialitiesPage() {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content />
      </Suspense>
    </PublicPage>
  );
}
