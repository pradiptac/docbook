import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getPublicClinicBySlug,
  listClinicBookableDoctors,
  listClinicReviews,
  toClinicReviewDto,
} from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { ReportReviewButton } from "@/app/doctor/[slug]/report-review-button";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) return { title: "Clinic" };
  const title = clinic.name;
  const description =
    clinic.description?.slice(0, 160) ||
    `View ${clinic.name} on Docbook — branches and bookable doctors.`;
  return {
    title,
    description,
    openGraph: { title, description },
  };
}

async function Content({ params }: Props) {
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) notFound();

  const bookable = await listClinicBookableDoctors(prisma, slug);
  const reviews = await listClinicReviews(prisma, slug);
  const ratingLabel =
    reviews.count > 0 && reviews.averageRating != null
      ? `${reviews.averageRating.toFixed(1)}★ (${reviews.count})`
      : null;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Clinic
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {clinic.name}
        </h1>
        {clinic.legalName ? (
          <p className="text-muted-foreground">{clinic.legalName}</p>
        ) : null}
        {ratingLabel ? (
          <p className="text-sm text-muted-foreground">{ratingLabel}</p>
        ) : null}
      </div>
      {clinic.description ? (
        <p className="max-w-2xl text-pretty">{clinic.description}</p>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Branches</h2>
        <ul className="text-muted-foreground">
          {clinic.branches
            .filter((b) => b.isActive)
            .map((b) => (
              <li key={b.id}>
                <strong className="text-foreground">{b.name}</strong>
                {b.isPrimary ? " · Primary" : ""}
                <br />
                {b.addressLine1}
                {b.addressLine2 ? `, ${b.addressLine2}` : ""}
                <br />
                {b.city}, {b.state} {b.pinCode}
                {b.contactPhone ? (
                  <>
                    <br />
                    {b.contactPhone}
                  </>
                ) : null}
              </li>
            ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Doctors at this clinic</h2>
        {bookable.length === 0 ? (
          <p className="text-muted-foreground">
            No bookable doctors listed yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {bookable.map((row) => (
              <li
                key={row.associationId}
                className="uv-panel flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1">
                  <p className="font-heading text-lg font-medium">
                    {row.doctor.displayName ?? row.doctor.slug}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {row.doctor.specialities.map((s) => s.name).join(" · ") ||
                      "Doctor"}
                    {` · ${row.branch.name}, ${row.branch.city}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/doctor/${row.doctor.slug}`}
                    className="uv-btn-ghost h-10"
                  >
                    Profile
                  </Link>
                  <Link
                    href={`/book/${row.doctor.slug}?associationId=${encodeURIComponent(row.associationId)}`}
                    className="uv-btn-primary h-10"
                  >
                    Book at branch
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {reviews.results.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Patient reviews</h2>
          <ul className="flex flex-col gap-3">
            {reviews.results.slice(0, 5).map((r) => {
              const dto = toClinicReviewDto(r);
              return (
                <li
                  key={dto.id}
                  className="uv-panel flex flex-col gap-2 p-4 text-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">
                      {dto.rating}★ · {dto.patient.name}
                    </p>
                    <ReportReviewButton reviewId={dto.id} kind="clinic" />
                  </div>
                  {dto.comment ? (
                    <p className="text-muted-foreground">{dto.comment}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <p className="text-sm text-muted-foreground">
        Contact: {clinic.contactPhone || clinic.contactEmail || "—"}
        {clinic.websiteUrl ? (
          <>
            {" "}
            ·{" "}
            <a href={clinic.websiteUrl} className="underline">
              Website
            </a>
          </>
        ) : null}
      </p>
    </div>
  );
}

export default function PublicClinicPage({ params }: Props) {
  return (
    <PageShell width="lg" chrome="app" title="Clinic" backHref="/search">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
