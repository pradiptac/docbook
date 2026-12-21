import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  CITY_TEMPLATE_SLUG,
  fillTemplateVars,
  getCitySpecialityContent,
  getDirectory,
  getPublishedBuilderDoc,
  getSeoPageByPath,
  searchDoctors,
} from "@docbook/business-logic";
import { JsonLdScript } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, faqPage, itemListJsonLd } from "@/lib/structured-data";
import { BookOpen, ChevronDown, MessageCircleQuestion } from "lucide-react";
import { HUE_TILE, hueAt, hueFor } from "@/lib/hues";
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
  // Live counts (doctors, fee range, video visits) when there is data.
  const content = seo?.description
    ? null
    : await getCitySpecialityContent(prisma, {
        city: cityLabel,
        citySlug: city,
        specialitySlug: speciality,
        specialityName: specialityLabel,
        platformName: branding.platformName,
      }).catch(() => null);
  const description =
    seo?.description ??
    content?.metaDescription ??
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
  const branding = await loadPlatformBranding();
  const content = await getCitySpecialityContent(prisma, {
    city: hub?.city ?? cityLabel,
    citySlug: city,
    specialitySlug: speciality,
    specialityName: specialityLabel,
    platformName: branding.platformName,
  }).catch(() => null);
  const faqLd = content?.faqs.length ? faqPage(content.faqs) : null;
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

  const placeName = hub?.city ?? cityLabel;
  return (
    <PageShell>
      <JsonLdScript data={faqLd ? [...structured, { "@context": "https://schema.org", ...faqLd }] : structured} />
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
        <p className="max-w-3xl text-muted-foreground">
          {content?.intro || "Approved doctors accepting online booking."}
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

      {content?.faqs.length ? (
        <section className="mt-12 flex flex-col gap-3" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="font-heading text-2xl font-semibold tracking-tight">
            Common questions
          </h2>
          <div className="flex flex-col gap-2">
            {content.faqs.map((f, i) => (
              <details key={f.question} className="uv-panel group p-4" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center gap-3 font-medium [&::-webkit-details-marker]:hidden">
                  <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${HUE_TILE[hueAt(i)]}`}>
                    <MessageCircleQuestion className="size-4" aria-hidden />
                  </span>
                  <span className="flex-1">{f.question}</span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-2 pl-10 text-sm text-muted-foreground">{f.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {content && (content.questions.length || content.articles.length) ? (
        <section className="mt-12 grid gap-6 lg:grid-cols-2">
          {content.questions.length ? (
            <div className="flex flex-col gap-3">
              <h2 className="font-heading text-2xl font-semibold tracking-tight">Answered by doctors</h2>
              <ul className="flex flex-col gap-2">
                {content.questions.map((q, i) => (
                  <li key={q.slug}>
                    <Link href={`/questions/${q.slug}`} className="uv-panel flex items-start gap-3 p-4 transition-colors hover:bg-muted">
                      <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${HUE_TILE[hueAt(i + 2)]}`}>
                        <MessageCircleQuestion className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{q.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {q.answers === 1 ? "1 answer" : `${q.answers} answers`}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={`/questions?speciality=${speciality}`} className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline">
                More {specialityLabel} questions
              </Link>
            </div>
          ) : null}
          {content.articles.length ? (
            <div className="flex flex-col gap-3">
              <h2 className="font-heading text-2xl font-semibold tracking-tight">Health articles</h2>
              <ul className="flex flex-col gap-2">
                {content.articles.map((a, i) => (
                  <li key={a.slug}>
                    <Link href={`/health/${a.slug}`} className="uv-panel flex items-start gap-3 p-4 transition-colors hover:bg-muted">
                      <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${HUE_TILE[hueAt(i + 4)]}`}>
                        <BookOpen className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{a.title}</span>
                        <span className="line-clamp-2 text-xs text-muted-foreground">{a.summary}</span>
                        <span className="text-xs text-muted-foreground">{a.readingMinutes} min read</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {content && (content.otherCities.length || content.otherSpecialities.length) ? (
        <section className="mt-12 flex flex-col gap-6">
          {content.otherCities.length ? (
            <div className="flex flex-col gap-2">
              <h2 className="text-base font-semibold">{specialityLabel} in other cities</h2>
              <ul className="flex flex-wrap gap-2">
                {content.otherCities.map((c) => (
                  <li key={c.citySlug}>
                    <Link
                      href={`/doctors/${c.citySlug}/${speciality}`}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${HUE_TILE[hueFor(c.citySlug)]}`}
                    >
                      {c.city}
                      <span className="text-xs opacity-75">{c.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {content.otherSpecialities.length ? (
            <div className="flex flex-col gap-2">
              <h2 className="text-base font-semibold">Other specialities in {placeName}</h2>
              <ul className="flex flex-wrap gap-2">
                {content.otherSpecialities.map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={`/doctors/${city}/${s.slug}`}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${HUE_TILE[hueFor(s.slug)]}`}
                    >
                      {s.name}
                      <span className="text-xs opacity-75">{s.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </PageShell>
  );
}
