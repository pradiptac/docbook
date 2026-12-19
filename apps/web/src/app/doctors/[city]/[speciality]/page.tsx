import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  CITY_TEMPLATE_SLUG,
  fillTemplateVars,
  getPublishedBuilderDoc,
  getSeoPageByPath,
  searchDoctors,
} from "@docbook/business-logic";
import { CmsPageRenderer } from "@/components/cms/page-renderer";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooterServer } from "@/components/marketing/site-footer-server";
import { PageShell } from "@/components/layout/page-shell";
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
  const seo = await getSeoPageByPath(prisma, path).catch(() => null);
  const cityLabel = titleCase(city);
  const specialityLabel = titleCase(speciality);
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
  const specialityLabel = titleCase(speciality);
  const { results: doctors } = await searchDoctors(prisma, {
    city: cityLabel,
    speciality: specialityLabel,
    limit: 24,
  }).catch(() => ({
    results: [] as Awaited<ReturnType<typeof searchDoctors>>["results"],
  }));
  if (doctors.length === 0) notFound();

  // Admins can design this page once in the builder (city × speciality template).
  const template = await getPublishedBuilderDoc(prisma, CITY_TEMPLATE_SLUG).catch(() => null);
  if (template) {
    const vars = { city: cityLabel, speciality: specialityLabel, citySlug: city, specialitySlug: speciality };
    return (
      <CmsPageRenderer
        doc={fillTemplateVars(template.doc, vars)}
        slug={CITY_TEMPLATE_SLUG}
        vars={vars}
        before={<SiteHeader />}
        after={<SiteFooterServer />}
      />
    );
  }

  return (
    <PageShell>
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
          <li key={d.id} className="uv-panel flex flex-col gap-1 p-5">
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
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
