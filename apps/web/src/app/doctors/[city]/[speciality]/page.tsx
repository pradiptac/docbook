import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  CITY_TEMPLATE_SLUG,
  fillTemplateVars,
  getDirectory,
  getPublishedBuilderDoc,
  getSeoPageByPath,
  searchDoctors,
} from "@docbook/business-logic";
import { JsonLdScript } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, itemListJsonLd } from "@/lib/structured-data";
import { CmsPageRenderer } from "@/components/cms/page-renderer";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooterServer } from "@/components/marketing/site-footer-server";
import { PageShell } from "@/components/layout/page-shell";
import { PlacementBadge, TrackedListItem } from "@/components/reach/tracked-item";
import { loadPlatformBranding } from "@/lib/platform-branding";

type Params = { params: Promise<{ city: string; speciality: string }> };

function titleCase(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { city, speciality } = await params;
  const path = `/doctors/${city}/${speciality}`;
  const branding = await loadPlatformBranding();
  const [seo, catalogue, directory] = await Promise.all([
    getSeoPageByPath(prisma, path).catch(() => null),
    prisma.speciality.findUnique({ where: { slug: speciality }, select: { name: true } }).catch(() => null),
    getDirectory(prisma).catch(() => null),
  ]);
  // Real names, not a title-cased slug: "ENT doctors in Bengaluru", not "Ent Doctors In Bengaluru".
  const cityLabel = directory?.cities.find((c) => c.citySlug === city)?.city ?? titleCase(city);
  const specialityLabel = catalogue?.name ?? titleCase(speciality);
  const title = seo?.title ?? `${specialityLabel} doctors in ${cityLabel}`;
  const description =
    seo?.description ??
    `Book approved ${specialityLabel} doctors in ${cityLabel} on ${branding.platformName}.`;
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: seo?.noIndex ? { index: false, follow: false } : undefined,
    openGraph: { title, description, type: "website", url: path },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CitySpecialityPage({ params }: Params) {
  // Resolve matches before streaming so empty city/speciality combos are HTTP 404.
  await connection();
  const { city, speciality } = await params;
  const cityLabel = titleCase(city);
  const catalogue = await prisma.speciality
    .findUnique({ where: { slug: speciality }, select: { name: true } })
    .catch(() => null);
  const specialityLabel = catalogue?.name ?? titleCase(speciality);
  // Match on the slug (or a name such as "ENT") so directory links always resolve.
  const { results: doctors } = await searchDoctors(prisma, {
    city: cityLabel,
    speciality: catalogue ? speciality : specialityLabel,
    limit: 24,
  }).catch(() => ({
    results: [] as Awaited<ReturnType<typeof searchDoctors>>["results"],
  }));
  if (doctors.length === 0) notFound();

  // Breadcrumb through the city hub when the directory knows this city.
  const hub = (await getDirectory(prisma).catch(() => null))?.cities.find((c) => c.citySlug === city) ?? null;
  const path = `/doctors/${city}/${speciality}`;
  const structured = [
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Cities", path: "/cities" },
      ...(hub ? [{ name: hub.city, path: `/india/${hub.state.slug}/${hub.citySlug}` }] : []),
      { name: `${specialityLabel} in ${hub?.city ?? cityLabel}`, path },
    ]),
    itemListJsonLd(
      `${specialityLabel} doctors in ${hub?.city ?? cityLabel}`,
      doctors.map((d) => ({ name: d.displayName ?? d.slug, path: `/doctor/${d.slug}` })),
    ),
  ];

  // Admins can design this page once in the builder (city × speciality template).
  const template = await getPublishedBuilderDoc(prisma, CITY_TEMPLATE_SLUG).catch(() => null);
  if (template) {
    const vars = { city: cityLabel, speciality: specialityLabel, citySlug: city, specialitySlug: speciality };
    return (
      <CmsPageRenderer
        doc={fillTemplateVars(template.doc, vars)}
        slug={CITY_TEMPLATE_SLUG}
        vars={vars}
        before={
          <>
            <JsonLdScript data={structured} />
            <SiteHeader />
          </>
        }
        after={<SiteFooterServer />}
      />
    );
  }

  return (
    <PageShell>
      <JsonLdScript data={structured} />
      {hub ? (
        <Link
          href={`/india/${hub.state.slug}/${hub.citySlug}`}
          className="w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          ← All doctors in {hub.city}
        </Link>
      ) : null}
      <div className="uv-fade-up flex flex-col gap-3">
        <p className="uv-label">Find care</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {specialityLabel} in {cityLabel}
        </h1>
        <p className="text-muted-foreground">
          Approved doctors accepting online booking.
        </p>
      </div>
      <ul className="uv-fade-up-delay mt-8 flex flex-col gap-4">
        {doctors.map((d) => (
          <TrackedListItem key={d.id} doctorId={d.id} placement={d.placement} campaignId={d.campaignId} className="uv-panel flex flex-col gap-1 p-5">
            <PlacementBadge placement={d.placement} />
            <Link
              href={`/doctor/${d.slug}`}
              className="font-heading text-xl font-medium hover:text-primary"
            >
              {d.displayName ?? d.slug}
            </Link>
            <p className="text-sm text-muted-foreground">
              {d.specialities.map((s) => s.name).join(", ")}
              {d.primaryLocation?.city ? `, ${d.primaryLocation.city}` : ""}
            </p>
            <Link
              href={`/book/${d.slug}`}
              className="mt-2 w-fit text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Book
            </Link>
          </TrackedListItem>
        ))}
      </ul>
    </PageShell>
  );
}
