import { Suspense } from "react";
import { ViewBeacon } from "@/components/engagement/view-beacon";
import { followOldSlug } from "@/lib/slug-redirect";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BadgeCheck, Building2, Globe, MapPin, Phone, Stethoscope } from "lucide-react";
import { prisma } from "@docbook/database";
import { ProfileBlocks } from "@/components/cms/profile-blocks";
import {
  PROMO_TEMPLATES,
  CLINIC_TEMPLATE_SLUG,
  getPublicClinicBySlug,
  listClinicBookableDoctors,
  listClinicReviews,
  listClinicAcceptedInsurers,
  toClinicReviewDto,
} from "@docbook/business-logic";
import { InsuranceChips } from "@/components/discovery/insurance-chips";
import { getCurrentUserContext } from "@/lib/session";
import { initialsOf } from "@/lib/format-ist";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { JsonLdScript } from "@/components/seo/json-ld";
import { medicalClinicJsonLd } from "@/lib/structured-data";
import { AppHeader } from "@/components/layout/app-header";
import { SiteHeader } from "@/components/layout/site-header";
import {
  ProfileAvatar,
  ProfileBadge,
  ProfileSection,
  RatingInline,
  ReviewList,
  StickyBookBar,
  bookButtonClass,
} from "@/components/profile/profile-parts";
import { ReportReviewButton } from "@/app/doctor/[slug]/report-review-button";
import { PromoGallery } from "@/app/doctor/[slug]/promo-gallery";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const branding = await loadPlatformBranding();
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) {
    return { title: "Clinic not found", robots: { index: false, follow: false } };
  }
  const primary = clinic.branches.find((b) => b.isPrimary && b.isActive);
  const title = clinic.name;
  const description = [
    primary ? `${primary.city}, ${primary.state}` : null,
    clinic.description?.slice(0, 120) ||
      `View ${clinic.name} on ${branding.platformName} — branches and bookable doctors.`,
  ]
    .filter(Boolean)
    .join(", ");
  return {
    title,
    description,
    alternates: { canonical: `/clinic/${slug}` },
    // Demo/QA profiles stay reachable by link but are never indexed.
    robots: clinic.isDemo ? { index: false, follow: false } : undefined,
    openGraph: {
      title,
      description,
      type: "website",
      url: `/clinic/${slug}`,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

const ghostButtonClass =
  "inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const smallBookClass =
  "uv-btn-primary h-10 rounded-lg px-5 text-sm font-semibold";

async function Content({ params }: Props) {
  await connection();
  const { slug } = await params;
  const [clinic, branding] = await Promise.all([
    getPublicClinicBySlug(prisma, slug),
    loadPlatformBranding(),
  ]);
  if (!clinic) notFound();

  const bookable = await listClinicBookableDoctors(prisma, slug);
  const reviews = await listClinicReviews(prisma, slug);
  const acceptedInsurers = await listClinicAcceptedInsurers(prisma, clinic.id).catch(() => []);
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
  const bookHrefFor = (row: (typeof bookable)[number]) =>
    `/book/${row.doctor.slug}?associationId=${encodeURIComponent(row.associationId)}`;
  const firstBookHref = bookable[0] ? bookHrefFor(bookable[0]) : "#doctors";
  const logoUrl = clinic.logoObjectKey
    ? `/api/v1/clinics/${encodeURIComponent(clinic.slug)}/logo`
    : null;
  const doctorCountLabel = `${bookable.length} doctor${bookable.length === 1 ? "" : "s"} taking bookings`;

  const bookingCard = (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div>
        <p className="text-sm text-muted-foreground">Book at this clinic</p>
        <p className="text-xl font-semibold tracking-[-0.02em] text-foreground">
          {bookable.length > 0 ? doctorCountLabel : "No doctors listed yet"}
        </p>
      </div>
      {bookable.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border/60">
          {bookable.slice(0, 3).map((row) => (
            <li key={row.associationId} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {row.doctor.displayName ?? row.doctor.slug}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {row.doctor.specialities.map((s) => s.name).join(", ") || "Doctor"}
                </p>
              </div>
              <Link href={bookHrefFor(row)} className={`${smallBookClass} shrink-0 px-4`}>
                Book
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <a
        href="#doctors"
        className={`${bookButtonClass} w-full ${bookable.length === 0 ? "pointer-events-none opacity-50" : ""}`}
        aria-disabled={bookable.length === 0}
      >
        See all doctors
      </a>
      <p className="text-center text-xs text-muted-foreground">
        Free for patients. Times shown in IST.
      </p>
    </div>
  );

  const reviewItems = reviews.results.slice(0, 5).map((r) => {
    const dto = toClinicReviewDto(r);
    return {
      id: dto.id,
      rating: dto.rating,
      patientName: dto.patient.name,
      comment: dto.comment,
      replyText: r.replyText,
      replyFrom: clinic.name,
    };
  });

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:pb-16">
      <ViewBeacon kind="clinic" slug={clinic.slug} />
      {clinic.isDemo ? null : (
        <JsonLdScript
          data={medicalClinicJsonLd({
            name: clinic.name,
            path: `/clinic/${clinic.slug}`,
            description: clinic.description,
            image: logoUrl,
            phone: clinic.contactPhone,
            address: primary
              ? {
                  line1: primary.addressLine1,
                  line2: primary.addressLine2,
                  city: primary.city,
                  state: primary.state,
                  pinCode: primary.pinCode,
                }
              : null,
            averageRating: reviews.averageRating,
            reviewCount: reviews.count,
            departments: [
              ...new Set(bookable.flatMap((row) => row.doctor.specialities.map((s) => s.name))),
            ].slice(0, 10),
          })}
        />
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
          <header className="uv-fade-up flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-start sm:p-6">
            <ProfileAvatar initials={initialsOf(clinic.name, "Cl")} photoUrl={logoUrl} square />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h1 className="font-sans text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-[29px]">
                {clinic.name}
              </h1>
              {clinic.legalName && clinic.legalName !== clinic.name ? (
                <p className="text-[15px] text-foreground/75">{clinic.legalName}</p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <ProfileBadge tone="brand">
                  <BadgeCheck className="size-3.5" aria-hidden />
                  Verified
                </ProfileBadge>
                {branches.length > 0 ? (
                  <ProfileBadge>
                    <Building2 className="size-3.5" aria-hidden />
                    {branches.length} branch{branches.length === 1 ? "" : "es"}
                  </ProfileBadge>
                ) : null}
                {bookable.length > 0 ? (
                  <ProfileBadge>
                    <Stethoscope className="size-3.5" aria-hidden />
                    {bookable.length} doctor{bookable.length === 1 ? "" : "s"}
                  </ProfileBadge>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <RatingInline average={reviews.averageRating} count={reviews.count} />
                {primary ? (
                  <span className="inline-flex items-center gap-1 text-sm text-foreground/75">
                    <MapPin className="size-3.5" aria-hidden />
                    {primary.city}, {primary.state}
                  </span>
                ) : null}
              </div>
            </div>
          </header>

          <div className="lg:hidden">{bookingCard}</div>

          {clinic.description || clinic.contactPhone || clinic.contactEmail || clinic.websiteUrl ? (
            <ProfileSection title="About">
              {clinic.description ? (
                <p className="text-pretty text-[15px] leading-relaxed text-foreground/75">
                  {clinic.description.trim()}
                </p>
              ) : null}
              <div className={`flex flex-col gap-2 ${clinic.description ? "mt-4" : ""}`}>
                {clinic.contactPhone ? (
                  <a
                    href={`tel:${clinic.contactPhone}`}
                    className="inline-flex w-fit items-center gap-2 text-sm text-foreground/85 underline-offset-4 hover:underline"
                  >
                    <Phone className="size-4 text-muted-foreground" aria-hidden />
                    {clinic.contactPhone}
                  </a>
                ) : clinic.contactEmail ? (
                  <a
                    href={`mailto:${clinic.contactEmail}`}
                    className="inline-flex w-fit items-center gap-2 text-sm text-foreground/85 underline-offset-4 hover:underline"
                  >
                    {clinic.contactEmail}
                  </a>
                ) : null}
                {clinic.websiteUrl ? (
                  <a
                    href={clinic.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-fit items-center gap-2 text-sm text-foreground/85 underline-offset-4 hover:underline"
                  >
                    <Globe className="size-4 text-muted-foreground" aria-hidden />
                    Website
                  </a>
                ) : null}
              </div>
            </ProfileSection>
          ) : null}

          {acceptedInsurers.length > 0 ? (
            <ProfileSection title="Insurance accepted">
              <InsuranceChips insurers={acceptedInsurers} />
            </ProfileSection>
          ) : null}

          <ProfileSection title="Doctors" id="doctors">
            {bookable.length === 0 ? (
              <p className="text-sm text-muted-foreground">No bookable doctors listed yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border/60">
                {bookable.map((row) => (
                  <li
                    key={row.associationId}
                    className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0 sm:flex-nowrap"
                  >
                    <span
                      aria-hidden
                      className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-ink"
                    >
                      {initialsOf(row.doctor.displayName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-foreground">
                        {row.doctor.displayName ?? row.doctor.slug}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {row.doctor.specialities.map((s) => s.name).join(", ") || "Doctor"}
                      </p>
                      <RatingInline
                        average={row.doctor.averageRating}
                        count={row.doctor.reviewCount}
                        compact
                      />
                      <p className="text-sm text-muted-foreground">
                        {row.branch.name}, {row.branch.city}
                      </p>
                    </div>
                    <div className="flex w-full gap-2 sm:w-auto">
                      <Link href={`/doctor/${row.doctor.slug}`} className={`${ghostButtonClass} flex-1 sm:flex-none`}>
                        Profile
                      </Link>
                      <Link href={bookHrefFor(row)} className={`${smallBookClass} flex-1 sm:flex-none`}>
                        Book
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ProfileSection>

          <ProfileSection title="Branches">
            {branches.length === 0 ? (
              <p className="text-sm text-muted-foreground">Branch details shared at booking.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border/60">
                {branches.map((b) => (
                  <li key={b.id} className="py-4 first:pt-0 last:pb-0">
                    <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-foreground">
                      {b.name}
                      {b.isPrimary ? <ProfileBadge>Main branch</ProfileBadge> : null}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {b.addressLine1}
                      {b.addressLine2 ? `, ${b.addressLine2}` : ""}
                      <br />
                      {b.city}, {b.state} {b.pinCode}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-x-4">
                      {b.contactPhone ? (
                        <a
                          href={`tel:${b.contactPhone}`}
                          className="inline-flex min-h-10 items-center text-sm text-foreground/85 underline-offset-4 hover:underline"
                        >
                          {b.contactPhone}
                        </a>
                      ) : null}
                      {b.latitude != null && b.longitude != null ? (
                        <a
                          href={
                            b.googleMapsUrl ||
                            `https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 items-center text-sm font-semibold text-brand underline-offset-4 hover:underline"
                        >
                          Get directions
                        </a>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ProfileSection>

          {reviewItems.length > 0 ? (
            <ProfileSection title="Patient reviews">
              <div className="mb-4">
                <RatingInline average={reviews.averageRating} count={reviews.count} />
              </div>
              <ReviewList
                reviews={reviewItems}
                renderReport={(id) => <ReportReviewButton reviewId={id} kind="clinic" />}
              />
            </ProfileSection>
          ) : null}

          {isOwner ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
              <PromoGallery
                slug={clinic.slug}
                titleName={clinic.name}
                brandName={branding.platformName}
                templates={PROMO_TEMPLATES}
                isOwner
                profilePath={`/clinic/${clinic.slug}`}
                promoApiBase={`/api/v1/clinics/${encodeURIComponent(clinic.slug)}/promo`}
                entityLabel="clinic"
              />
            </div>
          ) : null}
        </div>

        <aside className="sticky top-24 hidden lg:block" aria-label="Book at this clinic">
          {bookingCard}
        </aside>
      </div>

      <ProfileBlocks templateSlug={CLINIC_TEMPLATE_SLUG} vars={{ clinic: clinic.name, city: primary?.city ?? "" }} />

      {bookable.length > 0 ? (
        <StickyBookBar
          primary={bookable[0].doctor.displayName ?? "Book a doctor"}
          secondary={doctorCountLabel}
          href={firstBookHref}
          label="Book"
        />
      ) : null}
    </div>
  );
}

export default async function PublicClinicPage({ params }: Props) {
  // Resolve existence (and opt into dynamic rendering) before streaming so
  // unknown slugs return a true HTTP 404 instead of a soft 200.
  await connection();
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) {
    await followOldSlug("clinic", slug, (s) => `/clinic/${s}`);
    notFound();
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-canvas">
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
