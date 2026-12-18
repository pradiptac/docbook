import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  PROMO_TEMPLATES,
  getPublicClinicBySlug,
  listClinicBookableDoctors,
  listClinicReviews,
  toClinicReviewDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppHeader } from "@/components/layout/app-header";
import { SiteHeader } from "@/components/layout/site-header";
import { ReportReviewButton } from "@/app/doctor/[slug]/report-review-button";
import { PromoGallery } from "@/app/doctor/[slug]/promo-gallery";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) {
    return { title: "Clinic not found", robots: { index: false, follow: false } };
  }
  const primary = clinic.branches.find((b) => b.isPrimary && b.isActive);
  const title = clinic.name;
  const description = [
    primary ? `${primary.city}, ${primary.state}` : null,
    clinic.description?.slice(0, 120) ||
      `View ${clinic.name} on Docbook — branches and bookable doctors.`,
  ]
    .filter(Boolean)
    .join(", ");
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

async function Content({ params }: Props) {
  await connection();
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) notFound();

  const bookable = await listClinicBookableDoctors(prisma, slug);
  const reviews = await listClinicReviews(prisma, slug);
  const ctx = await getCurrentUserContext();
  const isOwner = Boolean(
    ctx?.me.user.id &&
      clinic.memberships.some(
        (m) => m.userId === ctx.me.user.id && m.role === "OWNER",
      ),
  );

  const branches = clinic.branches.filter((b) => b.isActive);
  const primary =
    branches.find((b) => b.isPrimary) ?? branches[0] ?? null;
  const ratingLabel =
    reviews.count > 0 && reviews.averageRating != null
      ? `${reviews.averageRating.toFixed(1)}★ (${reviews.count})`
      : null;
  const supportLine = [
    primary ? `${primary.city}` : null,
    branches.length > 0
      ? `${branches.length} branch${branches.length === 1 ? "" : "es"}`
      : null,
    bookable.length > 0
      ? `${bookable.length} doctor${bookable.length === 1 ? "" : "s"}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");
  const trustSentence =
    clinic.description?.trim().slice(0, 110) ||
    (bookable[0]
      ? `Book ${bookable[0].doctor.displayName ?? "a doctor"} at this clinic.`
      : "Confirmed visits with clear availability.");

  const firstBookHref = bookable[0]
    ? `/book/${bookable[0].doctor.slug}?associationId=${encodeURIComponent(bookable[0].associationId)}`
    : "#doctors";
  const initials = clinic.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="doctor-landing">
      <section className="doctor-landing-hero">
        <div className="doctor-landing-hero-media" aria-hidden>
          <div className="doctor-landing-hero-wash" />
          <div className="doctor-landing-hero-portrait">
            <span className="doctor-landing-initials">{initials || "Cl"}</span>
          </div>
        </div>
        <div className="doctor-landing-hero-copy">
          <p className="doctor-landing-brand uv-fade-up">Docbook</p>
          <h1 className="doctor-landing-name uv-fade-up-delay">{clinic.name}</h1>
          <p className="doctor-landing-support uv-fade-up-delay">{supportLine}</p>
          <p className="doctor-landing-trust uv-fade-up-delay-2">
            {trustSentence}
          </p>
          <div className="doctor-landing-cta uv-fade-up-delay-2">
            <a
              href="#doctors"
              className="uv-btn-primary hidden h-12 min-h-12 w-full touch-manipulation px-7 text-base sm:inline-flex sm:w-auto"
            >
              Book a doctor
            </a>
            <a
              href="#promote"
              className="uv-btn-ghost hidden h-12 min-h-12 border-white/25 bg-white/10 px-6 text-base text-white hover:bg-white/20 sm:inline-flex"
            >
              Promo kit
            </a>
          </div>
        </div>
      </section>

      <section className="doctor-landing-bookstrip" data-reveal>
        <div className="doctor-landing-bookstrip-inner">
          <div className="min-w-0">
            <p className="uv-label">
              Next step
            </p>
            <p className="mt-1 font-heading text-xl font-semibold tracking-tight sm:text-2xl">
              {bookable.length > 0
                ? `Book ${bookable[0].doctor.displayName ?? "a doctor"}`
                : "Explore this clinic"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {[
                ratingLabel,
                primary ? primary.name : null,
                clinic.contactPhone,
              ]
                .filter(Boolean)
                .join(", ") || "Confirmed on Docbook"}
            </p>
          </div>
          <Link
            href={firstBookHref}
            className="uv-btn-primary hidden h-12 min-h-12 shrink-0 touch-manipulation px-6 sm:inline-flex"
          >
            {bookable.length > 0 ? "See slots" : "View doctors"}
          </Link>
        </div>
      </section>

      {(clinic.description || clinic.legalName) && (
        <section className="doctor-landing-section" data-reveal>
          <div className="doctor-landing-section-inner">
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              About
            </h2>
            {clinic.legalName ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {clinic.legalName}
              </p>
            ) : null}
            <p className="mt-3 text-pretty text-base text-muted-foreground sm:text-lg">
              {clinic.description?.trim() ||
                `${clinic.name} accepts bookings through Docbook.`}
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
              Contact: {clinic.contactPhone || clinic.contactEmail || "—"}
              {clinic.websiteUrl ? (
                <>
                  {". "}
                  <a href={clinic.websiteUrl} className="underline">
                    Website
                  </a>
                </>
              ) : null}
            </p>
          </div>
        </section>
      )}

      <section className="doctor-landing-section doctor-landing-section-alt" data-reveal>
        <div className="doctor-landing-section-inner">
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Branches
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Locations where patients visit.
          </p>
          <ul className="mt-5 flex flex-col gap-5">
            {branches.map((b) => (
              <li key={b.id}>
                <p className="font-heading text-lg font-medium sm:text-xl">
                  {b.name}
                  {b.isPrimary ? (
                    <span className="ml-2 text-sm font-sans font-medium text-primary">
                      Primary
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 text-sm text-muted-foreground sm:text-base">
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
                </p>
                {b.latitude != null && b.longitude != null ? (
                  <a
                    href={
                      b.googleMapsUrl ||
                      `https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
                  >
                    Get directions
                  </a>
                ) : null}
              </li>
            ))}
            {branches.length === 0 ? (
              <li className="text-sm text-muted-foreground">
                Branch details shared at booking.
              </li>
            ) : null}
          </ul>
        </div>
      </section>

      <section
        id="doctors"
        className="doctor-landing-section scroll-mt-20"
        data-reveal
      >
        <div className="doctor-landing-section-inner">
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Doctors
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Book at a branch with an approved doctor.
          </p>
          {bookable.length === 0 ? (
            <p className="mt-5 text-sm text-muted-foreground">
              No bookable doctors listed yet.
            </p>
          ) : (
            <ul className="mt-5 flex flex-col gap-4">
              {bookable.map((row) => (
                <li
                  key={row.associationId}
                  className="border-t border-border/70 pt-4"
                >
                  <p className="font-heading text-lg font-medium">
                    {row.doctor.displayName ?? row.doctor.slug}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {row.doctor.specialities.map((s) => s.name).join(", ") ||
                      "Doctor"}
                    {`, ${row.branch.name}, ${row.branch.city}`}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Link
                      href={`/doctor/${row.doctor.slug}`}
                      className="uv-btn-ghost h-11 min-h-11 flex-1 touch-manipulation text-sm sm:flex-none"
                    >
                      Profile
                    </Link>
                    <Link
                      href={`/book/${row.doctor.slug}?associationId=${encodeURIComponent(row.associationId)}`}
                      className="uv-btn-primary h-11 min-h-11 flex-[1.4] touch-manipulation text-sm sm:flex-none"
                    >
                      Book
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {reviews.results.length > 0 ? (
        <section className="doctor-landing-section doctor-landing-section-alt" data-reveal>
          <div className="doctor-landing-section-inner">
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Reviews
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {ratingLabel ?? "Recent visits"}
            </p>
            <ul className="mt-5 flex flex-col gap-4">
              {reviews.results.slice(0, 5).map((r) => {
                const dto = toClinicReviewDto(r);
                return (
                  <li
                    key={dto.id}
                    className="border-t border-border/70 pt-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium sm:text-base">
                        {dto.rating}★ {dto.patient.name}
                      </p>
                      <ReportReviewButton reviewId={dto.id} kind="clinic" />
                    </div>
                    {dto.comment ? (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {dto.comment}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}

      <PromoGallery
        slug={clinic.slug}
        titleName={clinic.name}
        templates={PROMO_TEMPLATES}
        isOwner={isOwner}
        profilePath={`/clinic/${clinic.slug}`}
        promoApiBase={`/api/v1/clinics/${encodeURIComponent(clinic.slug)}/promo`}
        entityLabel="clinic"
      />

      <div className="doctor-landing-sticky-cta">
        <a
          href="#promote"
          className="uv-btn-ghost h-12 min-h-12 flex-1 touch-manipulation"
        >
          Share
        </a>
        <Link
          href={firstBookHref}
          className="uv-btn-primary h-12 min-h-12 flex-[1.4] touch-manipulation"
        >
          Book
        </Link>
      </div>
    </div>
  );
}

export default async function PublicClinicPage({ params }: Props) {
  // Resolve existence (and opt into dynamic rendering) before streaming so
  // unknown slugs return a true HTTP 404 instead of a soft 200.
  await connection();
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) notFound();

  return (
    <div className="doctor-landing-shell flex min-h-full flex-1 flex-col">
      <AppHeader title="Clinic" backHref="/search" />
      <div className="hidden md:block">
        <SiteHeader compact variant="app" />
      </div>
      <main className="flex flex-1 flex-col">
        <Suspense
          fallback={
            <p className="px-4 py-12 text-muted-foreground">Loading clinic…</p>
          }
        >
          <Content params={params} />
        </Suspense>
      </main>
    </div>
  );
}
