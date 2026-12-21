import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ClipboardList, House, Stethoscope, Timer } from "lucide-react";
import { prisma } from "@docbook/database";
import { listHealthCheckups, type LabTestCard } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { PublicPage } from "@/components/discovery/public-page";
import { AddToCart, CartBar } from "@/components/labs/add-to-cart";
import { rupees } from "@/components/labs/lab-ui";
import { JsonLdScript } from "@/components/seo/json-ld";
import { CHECKUP_AUDIENCE_META, checkupAudience, type CheckupAudienceMeta } from "@/lib/checkup-audiences";
import { HUE_INK, HUE_TILE } from "@/lib/hues";
import { itemListJsonLd } from "@/lib/structured-data";
import { loadPlatformBranding } from "@/lib/platform-branding";

type SP = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  await connection();
  const branding = await loadPlatformBranding();
  const audience = checkupAudience(one((await searchParams).for));
  const title = audience ? `Health checkup packages: ${audience.title.toLowerCase()}` : "Health checkup packages";
  const description = `Compare full body and preventive health checkups from partner labs on ${branding.platformName}. See the tests included, price, home sample collection and report time.`;
  const path = audience ? `/health-checkups?for=${audience.id}` : "/health-checkups";
  return { title, description, alternates: { canonical: path }, openGraph: { title, description, type: "website", url: path } };
}

function turnaroundLabel(hours: number) {
  if (hours < 24) return `Report in ${hours} h`;
  const days = Math.round(hours / 24);
  return `Report in ${days} day${days === 1 ? "" : "s"}`;
}

function PackageCard({ pkg, meta }: { pkg: LabTestCard; meta: CheckupAudienceMeta }) {
  return (
    <li className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Link href={`/lab-tests/${pkg.slug}`} className="text-[15px] font-semibold leading-snug text-foreground hover:text-brand">
            {pkg.name}
          </Link>
          <p className="text-xs text-muted-foreground">
            {pkg.lab.name}
            {pkg.lab.city ? ` · ${pkg.lab.city}` : ""}
          </p>
        </div>
        <p className="shrink-0 font-heading text-lg font-semibold tabular-nums">{rupees(pkg.pricePaise)}</p>
      </div>
      <ul className="flex flex-wrap gap-1.5 text-xs">
        <li className={`inline-flex items-center gap-1 rounded-full px-2 py-1 ${HUE_TILE[meta.hue]}`}>
          <ClipboardList className="size-3.5" aria-hidden />
          {pkg.includes.length ? `${pkg.includes.length} tests` : "Package"}
        </li>
        <li className="inline-flex items-center gap-1 rounded-full bg-hue-sky-soft px-2 py-1 text-hue-sky">
          <Timer className="size-3.5" aria-hidden />
          {turnaroundLabel(pkg.turnaroundHours)}
        </li>
        {pkg.homeCollection ? (
          <li className="inline-flex items-center gap-1 rounded-full bg-hue-peach-soft px-2 py-1 text-hue-peach">
            <House className="size-3.5" aria-hidden />
            Home collection
          </li>
        ) : null}
        {pkg.reviewIncluded ? (
          <li className="inline-flex items-center gap-1 rounded-full bg-hue-mint-soft px-2 py-1 text-hue-mint">
            <Stethoscope className="size-3.5" aria-hidden />
            Doctor review included
          </li>
        ) : null}
      </ul>
      {pkg.includes.length ? (
        <p className="line-clamp-2 text-xs text-muted-foreground">{pkg.includes.slice(0, 8).join(", ")}</p>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <Link href={`/lab-tests/${pkg.slug}`} className="text-sm font-medium text-brand hover:underline">
          See details
        </Link>
        <AddToCart id={pkg.id} lab={{ slug: pkg.lab.slug, name: pkg.lab.name }} />
      </div>
    </li>
  );
}

async function Content({ searchParams }: { searchParams: SP }) {
  await connection();
  const forParam = one((await searchParams).for);
  const active = checkupAudience(forParam);
  const data = await listHealthCheckups(prisma, { audience: active?.id ?? null });
  if (!data.enabled) notFound();

  const shown = data.groups.flatMap((g) => g.items);
  const chips = CHECKUP_AUDIENCE_META.filter((a) => data.counts[a.id]);

  return (
    <>
      <JsonLdScript
        data={itemListJsonLd(
          active ? `Health checkups: ${active.title}` : "Health checkup packages",
          shown.slice(0, 50).map((p) => ({ name: p.name, path: `/lab-tests/${p.slug}` })),
        )}
      />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Lab tests", path: "/lab-tests" },
          { name: "Health checkups", path: "/health-checkups" },
        ]}
      />
      <DiscoveryHero
        motion="labBubbles"
        eyebrow="Preventive care"
        title="Health checkup packages"
        subtitle="Regular checkups find problems early, when they are easier to treat. Pick a package for you or your family, with home sample collection where the lab offers it."
      />

      {chips.length ? (
        <nav aria-label="Who the checkup is for">
          <ul className="flex flex-wrap gap-2">
            <li>
              <Link
                href="/health-checkups"
                aria-current={!active ? "page" : undefined}
                className={`inline-flex h-9 items-center rounded-full border px-3.5 text-sm ${
                  !active ? "border-brand bg-brand-soft font-semibold text-brand-ink" : "border-border bg-card hover:border-brand/50"
                }`}
              >
                All
                <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">{data.total}</span>
              </Link>
            </li>
            {chips.map((a) => {
              const on = active?.id === a.id;
              const Icon = a.icon;
              return (
                <li key={a.id}>
                  <Link
                    href={`/health-checkups?for=${a.id}`}
                    aria-current={on ? "page" : undefined}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm ${
                      on ? `border-transparent font-semibold ${HUE_TILE[a.hue]}` : "border-border bg-card hover:border-brand/50"
                    }`}
                  >
                    <Icon className={`size-4 ${HUE_INK[a.hue]}`} aria-hidden />
                    {a.label}
                    <span className="text-xs text-muted-foreground tabular-nums">{data.counts[a.id]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}

      {data.groups.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No checkup packages here yet. See all{" "}
          <Link href="/lab-tests?kind=PACKAGE" className="text-brand hover:underline">
            lab packages
          </Link>
          .
        </p>
      ) : (
        data.groups.map((g) => {
          const meta = checkupAudience(g.audience) ?? CHECKUP_AUDIENCE_META[0]!;
          const Icon = meta.icon;
          return (
            <section key={g.audience} className="flex flex-col gap-3" aria-labelledby={`aud-${g.audience}`}>
              <div className="flex items-start gap-3">
                <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${HUE_TILE[meta.hue]}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 id={`aud-${g.audience}`} className="text-base font-semibold text-foreground">
                    {meta.title}
                    <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">{g.items.length}</span>
                  </h2>
                  <p className="text-sm text-muted-foreground">{meta.blurb}</p>
                </div>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((p) => (
                  <PackageCard key={p.id} pkg={p} meta={meta} />
                ))}
              </ul>
            </section>
          );
        })
      )}

      <p className="rounded-2xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
        Packages are run by partner labs. A checkup does not replace a visit to your doctor when you feel unwell. Where a package says
        &quot;Doctor review included&quot;, the lab&apos;s doctor goes through your report with you; the lab arranges it.
      </p>
      <CartBar />
    </>
  );
}

export default function HealthCheckupsPage({ searchParams }: { searchParams: SP }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
