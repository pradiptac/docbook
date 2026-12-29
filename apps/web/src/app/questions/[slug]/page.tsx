import { HUE_TILE, hueFor } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight, BadgeCheck, CalendarPlus, MessageCircleQuestion, UserRound } from "lucide-react";
import { prisma } from "@docbook/database";
import { getPublicQuestion } from "@docbook/business-logic";
import { detectEmergencyText } from "@docbook/validation";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { PublicPage } from "@/components/discovery/public-page";
import { EmergencyBanner, NotConsultationNotice } from "@/components/community/care-notices";
import { isoDay, shortDate } from "@/components/community/format";
import { JsonLdScript } from "@/components/seo/json-ld";
import { getTranslator } from "@/lib/i18n/server-t";
import { qaPageJsonLd } from "@/lib/structured-data";
import { loadSeoConfig } from "@/lib/seo-config";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const q = await getPublicQuestion(prisma, slug).catch(() => null);
  if (!q) return { title: "Question not found", robots: { index: false } };
  const description = (q.answers[0]?.body ?? q.details).replace(/\s+/g, " ").slice(0, 155);
  return {
    title: q.title,
    description,
    alternates: { canonical: `/questions/${q.slug}` },
    openGraph: { title: q.title, description, type: "article", url: `/questions/${q.slug}` },
  };
}

function Initials({ name }: { name: string }) {
  const letters = name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return <span aria-hidden>{letters || "Dr"}</span>;
}

async function Content({ params }: { params: Params }) {
  await connection();
  const { slug } = await params;
  const [{ t }, q, seo] = await Promise.all([getTranslator(), getPublicQuestion(prisma, slug).catch(() => null), loadSeoConfig()]);
  if (!q) notFound();
  const check = detectEmergencyText(q.title, q.details);
  const gender = { female: t("qa.gFemale"), male: t("qa.gMale"), other: t("qa.gOther") }[q.gender as "female" | "male" | "other"];
  const chips = [
    q.ageYears != null ? t("qa.age", { n: q.ageYears }) : null,
    gender ?? null,
    q.forSelf ? null : t("qa.forSomeone"),
  ].filter((c): c is string => Boolean(c));

  return (
    <>
      <JsonLdScript
        data={qaPageJsonLd({
          path: `/questions/${q.slug}`,
          title: q.title,
          text: q.details,
          askerName: q.askerFirstName,
          createdAt: q.createdAt,
          answers: q.answers.map((a, i) => ({
            text: a.body,
            createdAt: a.createdAt,
            doctorName: a.doctor.name,
            doctorPath: `/doctor/${a.doctor.slug}`,
            anchor: `answer-${i + 1}`,
          })),
          speakable: seo.speakable ? [".speak-title", ".speak-answer"] : undefined,
        })}
      />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: t("qa.crumb"), path: "/questions" },
          { name: q.speciality.name, path: `/questions?speciality=${q.speciality.slug}` },
          { name: q.title.length > 48 ? `${q.title.slice(0, 46)}…` : q.title, path: `/questions/${q.slug}` },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <article className="uv-fade-up relative overflow-hidden rounded-3xl border border-border bg-card p-5 sm:p-7">
            <div className="relative flex flex-col gap-3">
              <p className="flex flex-wrap items-center gap-2 text-xs">
                <Link
                  href={`/questions?speciality=${q.speciality.slug}`}
                  className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand-ink hover:underline"
                >
                  {q.speciality.name}
                </Link>
                {q.concern ? <span className={cn("rounded-full px-2.5 py-0.5 font-medium", HUE_TILE[hueFor(q.concern.name)])}>{q.concern.name}</span> : null}
                {chips.map((c) => (
                  <span key={c} className="rounded-full border border-border px-2.5 py-0.5 text-muted-foreground">
                    {c}
                  </span>
                ))}
              </p>
              <h1 className="speak-title font-sans text-2xl font-semibold leading-tight tracking-[-0.02em] text-balance text-foreground sm:text-[32px]">
                {q.title}
              </h1>
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-foreground/90">{q.details}</p>
              <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-muted">
                  <UserRound className="size-3.5" aria-hidden />
                </span>
                {q.askerFirstName ? t("qa.askedBy", { name: q.askerFirstName }) : t("qa.askedAnon")}
                <span aria-hidden>·</span>
                <time dateTime={isoDay(q.createdAt)}>{shortDate(q.createdAt)}</time>
              </p>
            </div>
          </article>

          {check.emergency ? <EmergencyBanner selfHarm={check.selfHarm} /> : null}

          <section aria-labelledby="answers" className="flex flex-col gap-3">
            <h2 id="answers" className="font-sans text-lg font-semibold tracking-[-0.01em]">
              {q.answers.length === 1 ? t("qa.oneAnswer") : t("qa.answersCount", { n: q.answers.length })}
            </h2>
            {q.answers.map((a, i) => (
              <article
                key={a.id}
                id={`answer-${i + 1}`}
                className="db-fade-in-rise scroll-mt-24 rounded-3xl border border-border bg-card p-5 sm:p-6"
                style={{ animationDelay: `${Math.min(i, 4) * 70}ms` }}
              >
                <header className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/doctor/${a.doctor.slug}`}
                    className="inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-soft text-sm font-semibold text-brand-ink ring-2 ring-card"
                  >
                    {a.doctor.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.doctor.photoUrl} alt="" className="size-full object-cover" loading="lazy" />
                    ) : (
                      <Initials name={a.doctor.name} />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5">
                      <Link href={`/doctor/${a.doctor.slug}`} className="font-semibold text-foreground hover:text-brand hover:underline">
                        {a.doctor.name}
                      </Link>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                        <BadgeCheck className="size-3" aria-hidden />
                        {t("qa.verifiedDoctor")}
                      </span>
                    </p>
                    <p className="text-[13px] text-muted-foreground">
                      {[a.doctor.specialities.join(", "), a.doctor.yearsExperience ? t("qa.yearsExp", { n: a.doctor.yearsExperience }) : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <time dateTime={isoDay(a.createdAt)} className="w-full text-xs text-muted-foreground sm:w-auto">
                    {t("qa.answeredOn", { date: shortDate(a.createdAt) })}
                  </time>
                </header>
                <div className={cn(i === 0 && "speak-answer", "mt-4 whitespace-pre-line rounded-xl bg-brand-soft/40 px-4 py-3 text-[15px] leading-relaxed text-foreground")}>{a.body}</div>
                <footer className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/book/${a.doctor.slug}`} className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold">
                    <CalendarPlus className="size-4" aria-hidden />
                    {t("qa.bookWith", { name: a.doctor.name })}
                  </Link>
                  <Link href={`/doctor/${a.doctor.slug}`} className="uv-btn-secondary h-10 rounded-xl px-4 text-sm">
                    {t("qa.viewProfile")}
                  </Link>
                </footer>
              </article>
            ))}
          </section>

          <NotConsultationNotice />
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <div className="relative overflow-hidden rounded-3xl border border-brand/25 bg-brand-soft/70 p-5">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-brand">
                <MessageCircleQuestion className="size-5" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="font-semibold text-foreground">{t("qa.haveQuestion")}</p>
                <p className="text-sm text-muted-foreground">{t("qa.haveQuestionHint")}</p>
              </div>
            </div>
            <Link href="/questions/ask" className="uv-btn-primary mt-3 h-10 w-full gap-2 rounded-xl text-sm font-semibold">
              {t("qa.askCta")}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          {q.related.length ? (
            <nav aria-labelledby="related" className="rounded-3xl border border-border bg-card p-5">
              <h2 id="related" className="text-sm font-semibold text-foreground">
                {t("qa.related")}
              </h2>
              <ul className="mt-2 flex flex-col">
                {q.related.map((r) => (
                  <li key={r.slug} className="border-b border-border/70 last:border-0">
                    <Link href={`/questions/${r.slug}`} className="block py-2.5 text-sm leading-snug text-foreground hover:text-brand">
                      {r.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </aside>
      </div>
    </>
  );
}

export default function QuestionPage({ params }: { params: Params }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />}>
        <Content params={params} />
      </Suspense>
    </PublicPage>
  );
}
