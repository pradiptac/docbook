import { Suspense } from "react";
import { MedicalMotion } from "@/components/illustrations/medical-motion";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Building2, ClipboardList, FlaskConical, Home, Stethoscope, Timer, Utensils } from "lucide-react";
import { prisma } from "@docbook/database";
import { AuthorizationError, getLabTestPage } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { PublicPage } from "@/components/discovery/public-page";
import { AddToCart, CartBar } from "@/components/labs/add-to-cart";
import { SAMPLE_KEYS, rupees, turnaround } from "@/components/labs/lab-ui";
import { getTranslator } from "@/lib/i18n/server-t";
import { checkupAudience } from "@/lib/checkup-audiences";
import { HUE_TILE } from "@/lib/hues";

type Params = Promise<{ slug: string }>;

async function load(slug: string) {
  try {
    return await getLabTestPage(prisma, slug);
  } catch (e) {
    if (e instanceof AuthorizationError && e.status === 404) return null;
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Lab test" };
  const title = `${data.test.name} at ${data.test.lab.name}`;
  const description = data.test.description ?? `Book ${data.test.name} at ${data.test.lab.name}. ${rupees(data.test.pricePaise)}.`;
  return { title, description, alternates: { canonical: `/lab-tests/${slug}` }, openGraph: { title, description, url: `/lab-tests/${slug}` } };
}

async function Content({ params }: { params: Params }) {
  await connection();
  const { slug } = await params;
  const [{ t }, data] = await Promise.all([getTranslator(), load(slug)]);
  if (!data) notFound();
  const { test, lab, concerns, more } = data;
  const audience = test.kind === "PACKAGE" ? checkupAudience(test.audience) : null;
  const facts = [
    { icon: FlaskConical, label: t("labs.sample"), value: t(SAMPLE_KEYS[test.sampleType] ?? "labs.sampleOther") },
    { icon: Timer, label: t("labs.turnaround"), value: turnaround(t, test.turnaroundHours) },
    {
      icon: Home,
      label: t("labs.homeCollection"),
      value: test.homeCollection
        ? lab && lab.collectionFeePaise > 0
          ? t("labs.homeYesFee", { fee: rupees(lab.collectionFeePaise) })
          : t("labs.homeYesFree")
        : t("labs.homeNo"),
    },
  ];

  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("labs.title"), path: "/lab-tests" },
          { name: test.name, path: `/lab-tests/${test.slug}` },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article className="flex flex-col gap-5">
          <header className="uv-fade-up flex flex-col gap-2">
            {test.kind === "PACKAGE" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-fit rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-ink">{t("labs.package")}</span>
                {audience ? (
                  <Link
                    href={`/health-checkups?for=${audience.id}`}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold hover:opacity-90 ${HUE_TILE[audience.hue]}`}
                  >
                    <audience.icon className="size-3.5" aria-hidden />
                    For {audience.label.toLowerCase()}
                  </Link>
                ) : null}
              </div>
            ) : null}
            <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{test.name}</h1>
            <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <Building2 className="size-4" aria-hidden />
              <Link href={`/lab-tests?q=&city=${encodeURIComponent(test.lab.city ?? "")}`} className="hover:text-foreground">
                {test.lab.name}
              </Link>
              {lab?.branch ? ` · ${[lab.branch.addressLine1, lab.branch.city].filter(Boolean).join(", ")}` : ""}
            </p>
            {test.description ? <p className="max-w-2xl text-[15px] text-pretty text-foreground/90">{test.description}</p> : null}
          </header>

          <dl className="grid gap-2.5 sm:grid-cols-3">
            {facts.map((f) => (
              <div key={f.label} className="rounded-2xl border border-border bg-card p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <f.icon className="size-4 text-brand" aria-hidden />
                  {f.label}
                </dt>
                <dd className="mt-1 text-sm font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>

          {test.reviewIncluded ? (
            <p className="flex items-start gap-3 rounded-2xl bg-hue-mint-soft p-3.5 text-sm text-foreground">
              <Stethoscope className="mt-0.5 size-5 shrink-0 text-hue-mint" aria-hidden />
              <span>
                <span className="font-semibold">Doctor review included.</span> When your report is ready, the lab&apos;s doctor goes
                through the results with you. The lab contacts you to arrange it.
              </span>
            </p>
          ) : null}

          <section className="uv-panel flex flex-col gap-2 p-4" aria-labelledby="prep">
            <h2 id="prep" className="flex items-center gap-2 text-base font-semibold">
              <Utensils className="size-4 text-brand" aria-hidden />
              {t("labs.preparation")}
            </h2>
            <p className="text-sm text-muted-foreground">{test.preparation || t("labs.noPreparation")}</p>
          </section>

          {test.includes.length ? (
            <section className="uv-panel flex flex-col gap-2 p-4" aria-labelledby="includes">
              <h2 id="includes" className="flex items-center gap-2 text-base font-semibold">
                <ClipboardList className="size-4 text-brand" aria-hidden />
                {t("labs.includes", { n: test.includes.length })}
              </h2>
              <ul className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                {test.includes.map((x) => (
                  <li key={x} className="before:mr-2 before:text-brand before:content-['•']">
                    {x}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {concerns.length ? (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">{t("labs.helpsWith")}</span>
              {concerns.map((c) => (
                <Link key={c.slug} href={`/lab-tests?concern=${encodeURIComponent(c.slug)}`} className="rounded-full border border-border bg-card px-3 py-1 hover:border-brand/50">
                  {c.name}
                </Link>
              ))}
            </p>
          ) : null}
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="uv-panel flex flex-col gap-3 p-5">
            <MedicalMotion name="microscope" className="mx-auto hidden w-44 lg:block" />
            <p className="text-sm text-muted-foreground">{t("labs.price")}</p>
            <p className="font-heading text-3xl font-semibold tabular-nums">{rupees(test.pricePaise)}</p>
            <AddToCart id={test.id} lab={{ slug: test.lab.slug, name: test.lab.name }} size="lg" />
            <p className="text-xs text-muted-foreground">{t("labs.payFirstNote")}</p>
          </div>
        </aside>
      </div>

      {more.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="more">
          <h2 id="more" className="text-base font-semibold">
            {t("labs.moreFromLab", { lab: test.lab.name })}
          </h2>
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
                <Link href={`/lab-tests/${m.slug}`} className="min-w-0 text-sm font-medium hover:text-brand">
                  {m.name}
                </Link>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{rupees(m.pricePaise)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <CartBar />
    </>
  );
}

export default function LabTestPage({ params }: { params: Params }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content params={params} />
      </Suspense>
    </PublicPage>
  );
}
