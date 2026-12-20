import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight, BadgeCheck, Building2, MapPin, Search, Stethoscope } from "lucide-react";
import { prisma } from "@docbook/database";
import { getCityHub, listDirectoryCities, type CityHub } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { JsonLdScript } from "@/components/seo/json-ld";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { itemListJsonLd } from "@/lib/structured-data";

type Params = { params: Promise<{ state: string; city: string }> };

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

async function loadHub(params: Params["params"]): Promise<CityHub | null> {
  const { state, city } = await params;
  return getCityHub(prisma, state.toLowerCase(), city.toLowerCase()).catch(() => null);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const [hub, branding] = await Promise.all([loadHub(params), loadPlatformBranding()]);
  if (!hub) return { title: "City not found", robots: { index: false, follow: false } };
  const path = `/india/${hub.state.slug}/${hub.citySlug}`;
  const title = `Doctors and clinics in ${hub.city}, ${hub.state.name}`;
  const top = hub.specialities.slice(0, 3).map((s) => s.name).join(", ");
  const description = `${plural(hub.doctorCount, "verified doctor")}${
    hub.clinicCount ? ` and ${plural(hub.clinicCount, "clinic")}` : ""
  } in ${hub.city}${top ? `, including ${top}` : ""}. Book on ${branding.platformName}.`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, type: "website", url: path },
  };
}

function Stat({ icon, value, label }: { icon: ReactNode; value: number; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3">
      <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">{icon}</span>
      <div className="flex flex-col">
        <span className="font-sans text-xl font-semibold tabular-nums text-foreground">{value.toLocaleString("en-IN")}</span>
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}

async function Content({ hub }: { hub: CityHub }) {
  await connection();
  const path = `/india/${hub.state.slug}/${hub.citySlug}`;
  const nearby = (await listDirectoryCities(prisma).catch(() => []))
    .filter((c) => c.state.slug === hub.state.slug && c.citySlug !== hub.citySlug)
    .slice(0, 8);
  const specialityPath = (slug: string) => `/doctors/${hub.citySlug}/${slug}`;

  return (
    <>
      <JsonLdScript
        data={itemListJsonLd(
          `Specialities in ${hub.city}`,
          hub.specialities.map((s) => ({ name: `${s.name} in ${hub.city}`, path: specialityPath(s.slug) })),
        )}
      />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Cities", path: "/cities" },
          { name: `${hub.city}, ${hub.state.name}`, path },
        ]}
      />
      <DiscoveryHero art="clinic"
        eyebrow={
          <>
            <MapPin className="size-3.5" aria-hidden />
            {hub.state.name}
          </>
        }
        title={`Doctors and clinics in ${hub.city}`}
        subtitle="Every number counts verified profiles only. Pick a speciality to see who is available and book online."
      >
        <div className="flex flex-col gap-3">
          <div className="grid max-w-xl grid-cols-3 gap-2.5">
            <Stat icon={<BadgeCheck className="size-4" aria-hidden />} value={hub.doctorCount} label="Verified doctors" />
            <Stat icon={<Building2 className="size-4" aria-hidden />} value={hub.clinicCount} label="Clinics" />
            <Stat icon={<Stethoscope className="size-4" aria-hidden />} value={hub.specialities.length} label="Specialities" />
          </div>
          <Link
            href={`/search?city=${encodeURIComponent(hub.city)}`}
            className="uv-btn-primary inline-flex h-11 w-fit items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          >
            <Search className="size-4" aria-hidden />
            Search all doctors in {hub.city}
          </Link>
        </div>
      </DiscoveryHero>

      {hub.specialities.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="specialities">
          <h2 id="specialities" className="font-sans text-xl font-semibold tracking-[-0.01em] text-foreground">
            Specialities in {hub.city}
          </h2>
          <ul className="db-stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {hub.specialities.map((s, i) => (
              <li key={s.slug} style={{ ["--i" as string]: i }}>
                <Link
                  href={specialityPath(s.slug)}
                  className="group flex h-full flex-col gap-2 rounded-2xl border border-border bg-card p-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_14px_30px_-20px_rgb(15_42_40/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0"
                >
                  <span className="text-[15px] font-semibold leading-snug text-foreground">{s.name}</span>
                  <span className="mt-auto inline-flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
                    {plural(s.count, "doctor")}
                    <ArrowRight className="size-3.5 text-brand transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hub.clinics.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="clinics">
          <h2 id="clinics" className="font-sans text-xl font-semibold tracking-[-0.01em] text-foreground">
            Clinics in {hub.city}
          </h2>
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {hub.clinics.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/clinic/${c.slug}`}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[15px] font-medium text-foreground hover:border-brand/40"
                >
                  <span className="inline-flex size-9 items-center justify-center rounded-xl bg-info-soft text-info">
                    <Building2 className="size-4" aria-hidden />
                  </span>
                  <span className="truncate">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          {hub.clinicCount > hub.clinics.length ? (
            <Link
              href={`/search?tab=clinics&city=${encodeURIComponent(hub.city)}`}
              className="w-fit text-sm font-medium text-brand underline-offset-4 hover:underline"
            >
              See all {hub.clinicCount} clinics
            </Link>
          ) : null}
        </section>
      ) : null}

      {nearby.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="nearby">
          <h2 id="nearby" className="font-sans text-lg font-semibold text-foreground">
            More cities in {hub.state.name}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {nearby.map((c) => (
              <li key={c.citySlug}>
                <Link
                  href={`/india/${c.state.slug}/${c.citySlug}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm text-foreground hover:border-brand/40 hover:text-brand"
                >
                  {c.city}
                  <span className="text-xs text-muted-foreground">{c.doctorCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Link href="/cities" className="w-fit text-sm font-medium text-brand underline-offset-4 hover:underline">
        All cities
      </Link>
    </>
  );
}

export default async function CityHubPage({ params }: Params) {
  // Resolve before streaming so unknown state/city pairs are a real HTTP 404.
  await connection();
  const hub = await loadHub(params);
  if (!hub) notFound();
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content hub={hub} />
      </Suspense>
    </PublicPage>
  );
}
