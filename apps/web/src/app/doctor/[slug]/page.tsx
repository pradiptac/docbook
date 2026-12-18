import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  PROMO_TEMPLATES,
  findNextAvailableSlot,
  getPublicDoctorBySlug,
  listDoctorReviews,
  toReviewDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppHeader } from "@/components/layout/app-header";
import { SiteHeader } from "@/components/layout/site-header";
import { ReportReviewButton } from "./report-review-button";
import { PromoGallery } from "./promo-gallery";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) {
    return { title: "Doctor not found", robots: { index: false, follow: false } };
  }
  const specialities = doctor.specialities
    .map((s) => s.speciality.name)
    .filter(Boolean)
    .join(", ");
  const city = doctor.locations[0]?.city;
  const title = doctor.displayName ?? "Doctor";
  const description = [
    specialities || "Doctor",
    city ? `in ${city}` : null,
    doctor.yearsExperience != null
      ? `${doctor.yearsExperience} years experience`
      : null,
    doctor.bio?.slice(0, 120) || "Book an appointment on Docbook",
  ]
    .filter(Boolean)
    .join(", ");
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

async function Content({ params }: Props) {
  await connection();
  const { slug } = await params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) notFound();
  const reviews = await listDoctorReviews(prisma, slug);
  const ctx = await getCurrentUserContext();
  const isOwner = Boolean(
    ctx?.me.user.id && doctor.userId === ctx.me.user.id,
  );

  let nextAvailableAt: string | null = null;
  try {
    nextAvailableAt = await findNextAvailableSlot(prisma, doctor);
  } catch {
    nextAvailableAt = null;
  }

  const fee =
    doctor.consultationFeePaise != null
      ? `₹${(doctor.consultationFeePaise / 100).toFixed(0)}`
      : null;
  const specialityLabel =
    doctor.specialities.map((s) => s.speciality.name).join(", ") || "Doctor";
  const primary = doctor.locations[0] ?? null;
  const ratingLabel =
    reviews.count > 0 && reviews.averageRating != null
      ? `${reviews.averageRating.toFixed(1)}★ (${reviews.count})`
      : null;
  const nextLabel = nextAvailableAt
    ? new Date(nextAvailableAt).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;
  const supportLine = [
    specialityLabel,
    primary?.city,
    doctor.yearsExperience != null
      ? `${doctor.yearsExperience}+ yrs`
      : null,
  ]
    .filter(Boolean)
    .join(", ");
  const trustSentence = nextLabel
    ? `Next open ${nextLabel}. Book in under a minute.`
    : doctor.bio?.trim().slice(0, 110) ||
      "Confirmed visits with clear availability.";

  const bookHref = `/book/${doctor.slug}`;
  const initials = (doctor.displayName ?? "Dr")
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
            <span className="doctor-landing-initials">{initials || "Dr"}</span>
          </div>
        </div>
        <div className="doctor-landing-hero-copy">
          <p className="doctor-landing-brand uv-fade-up">Docbook</p>
          <h1 className="doctor-landing-name uv-fade-up-delay">
            {doctor.displayName}
          </h1>
          <p className="doctor-landing-support uv-fade-up-delay">{supportLine}</p>
          <p className="doctor-landing-trust uv-fade-up-delay-2">
            {trustSentence}
          </p>
          {/* Desktop / large phones in landscape: inline CTAs. Phone uses sticky bar. */}
          <div className="doctor-landing-cta uv-fade-up-delay-2">
            <Link
              href={bookHref}
              className="uv-btn-primary hidden h-12 min-h-12 w-full touch-manipulation px-7 text-base sm:inline-flex sm:w-auto"
            >
              Book appointment
            </Link>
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
              {nextLabel ? `Next available ${nextLabel}` : "Choose a slot"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {[
                fee ? fee : null,
                ratingLabel,
                doctor.offersTelemedicine ? "Video OK" : null,
              ]
                .filter(Boolean)
                .join(", ") || "Confirmed on Docbook"}
            </p>
          </div>
          <Link
            href={bookHref}
            className="uv-btn-primary hidden h-12 min-h-12 shrink-0 touch-manipulation px-6 sm:inline-flex"
          >
            See slots
          </Link>
        </div>
      </section>

      <section className="doctor-landing-section" data-reveal>
        <div className="doctor-landing-section-inner">
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            About
          </h2>
          <p className="mt-3 text-pretty text-base text-muted-foreground sm:text-lg">
            {doctor.bio?.trim() ||
              `${doctor.displayName} practices ${specialityLabel.toLowerCase()} and accepts bookings through Docbook.`}
          </p>
          <p className="mt-4 text-sm text-muted-foreground">
            Languages: {doctor.languages.join(", ") || "—"}
          </p>
          {doctor.qualifications.length > 0 ? (
            <ul className="mt-5 flex flex-col gap-2 text-sm text-foreground/90 sm:text-base">
              {doctor.qualifications.map((q) => (
                <li key={q.id}>
                  <span className="font-medium">{q.degree}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    — {q.institution}
                    {q.year ? ` (${q.year})` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      <section className="doctor-landing-section doctor-landing-section-alt" data-reveal>
        <div className="doctor-landing-section-inner">
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Visit
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Chamber and clinic locations.
          </p>
          <ul className="mt-5 flex flex-col gap-5">
            {doctor.locations.map((l) => (
              <li key={l.id}>
                <p className="font-heading text-lg font-medium sm:text-xl">
                  {l.name}
                </p>
                <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                  {l.addressLine1}
                  {l.addressLine2 ? `, ${l.addressLine2}` : ""}
                  <br />
                  {l.city}, {l.state} {l.pinCode}
                </p>
                {l.latitude != null && l.longitude != null ? (
                  <a
                    href={
                      l.googleMapsUrl ||
                      `https://www.google.com/maps/dir/?api=1&destination=${l.latitude},${l.longitude}`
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
            {doctor.locations.length === 0 ? (
              <li className="text-sm text-muted-foreground">
                Location shared at booking.
              </li>
            ) : null}
          </ul>
        </div>
      </section>

      {reviews.results.length > 0 ? (
        <section className="doctor-landing-section" data-reveal>
          <div className="doctor-landing-section-inner">
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Reviews
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {ratingLabel ?? "Recent visits"}
            </p>
            <ul className="mt-5 flex flex-col gap-4">
              {reviews.results.slice(0, 5).map((r) => {
                const dto = toReviewDto(r);
                return (
                  <li
                    key={dto.id}
                    className="border-t border-border/70 pt-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium sm:text-base">
                        {dto.rating}★ {dto.patient.name}
                      </p>
                      <ReportReviewButton reviewId={dto.id} kind="doctor" />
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
        slug={doctor.slug}
        titleName={doctor.displayName ?? doctor.slug}
        templates={PROMO_TEMPLATES}
        isOwner={isOwner}
        profilePath={`/doctor/${doctor.slug}`}
        promoApiBase={`/api/v1/doctors/${encodeURIComponent(doctor.slug)}/promo`}
        entityLabel="doctor"
      />

      <div className="doctor-landing-sticky-cta">
        <a
          href="#promote"
          className="uv-btn-ghost h-12 min-h-12 flex-1 touch-manipulation"
        >
          Share
        </a>
        <Link
          href={bookHref}
          className="uv-btn-primary h-12 min-h-12 flex-[1.4] touch-manipulation"
        >
          Book
        </Link>
      </div>
    </div>
  );
}

export default async function PublicDoctorPage({ params }: Props) {
  // Resolve existence (and opt into dynamic rendering) before streaming so
  // unknown slugs return a true HTTP 404 instead of a soft 200.
  await connection();
  const { slug } = await params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) notFound();

  return (
    <div className="doctor-landing-shell flex min-h-full flex-1 flex-col">
      <AppHeader title="Doctor" backHref="/search" />
      <div className="hidden md:block">
        <SiteHeader compact variant="app" />
      </div>
      <main className="flex flex-1 flex-col">
        <Suspense
          fallback={
            <p className="px-4 py-12 text-muted-foreground">Loading doctor…</p>
          }
        >
          <Content params={params} />
        </Suspense>
      </main>
    </div>
  );
}
