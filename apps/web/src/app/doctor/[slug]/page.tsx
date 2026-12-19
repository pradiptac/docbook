import { Suspense } from "react";
import { ViewBeacon } from "@/components/engagement/view-beacon";
import { followOldSlug } from "@/lib/slug-redirect";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BadgeCheck, CalendarClock, Clock3, GraduationCap, Languages, MapPin, Video } from "lucide-react";
import { SaveDoctorButton } from "@/components/engagement/save-doctor-button";
import { prisma } from "@docbook/database";
import { ProfileBlocks } from "@/components/cms/profile-blocks";
import {
  PROMO_TEMPLATES,
  findNextAvailableSlot,
  DOCTOR_TEMPLATE_SLUG,
  getPublicDoctorBySlug,
  listDoctorReviews,
  resolveLandingTemplate,
  toReviewDto,
  activeRunningLate,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { formatPublicFee, formatIstDateTime, initialsOf } from "@/lib/format-ist";
import { loadPlatformBranding } from "@/lib/platform-branding";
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
import { ReportReviewButton } from "./report-review-button";
import { PromoGallery } from "./promo-gallery";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const branding = await loadPlatformBranding();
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
    `${specialities || "Doctor"}${city ? ` in ${city}` : ""}`,
    doctor.yearsExperience != null
      ? `${doctor.yearsExperience} years experience`
      : null,
    doctor.bio?.slice(0, 120) ||
      `Book an appointment on ${branding.platformName}`,
  ]
    .filter(Boolean)
    .join(". ");
  return {
    title,
    description,
    alternates: { canonical: `/doctor/${slug}` },
    // Demo/QA profiles stay reachable by link but are never indexed.
    robots: doctor.isDemo ? { index: false, follow: false } : undefined,
    openGraph: {
      title,
      description,
      type: "profile",
      url: `/doctor/${slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

async function Content({ params, searchParams }: Props) {
  await connection();
  const { slug } = await params;
  const [doctor, branding] = await Promise.all([
    getPublicDoctorBySlug(prisma, slug),
    loadPlatformBranding(),
  ]);
  if (!doctor) notFound();
  const reviews = await listDoctorReviews(prisma, slug);
  const ctx = await getCurrentUserContext();
  const isOwner = Boolean(
    ctx?.me.user.id && doctor.userId === ctx.me.user.id,
  );
  const sp = searchParams ? await searchParams : {};
  const previewKey =
    typeof sp.previewTemplate === "string" ? sp.previewTemplate : null;
  const canPreview =
    Boolean(previewKey) &&
    (isOwner || Boolean(ctx?.roles.includes("SUPER_ADMIN")));
  const template = await resolveLandingTemplate(prisma, {
    targetType: "DOCTOR",
    landingTemplateId: doctor.landingTemplateId,
    previewKey: canPreview ? previewKey : null,
  });
  const heroStyle =
    template &&
    typeof template.config === "object" &&
    template.config &&
    "heroStyle" in template.config
      ? String((template.config as { heroStyle?: string }).heroStyle ?? "classic")
      : "classic";

  let nextAvailableAt: string | null = null;
  try {
    nextAvailableAt = await findNextAvailableSlot(prisma, doctor);
  } catch {
    nextAvailableAt = null;
  }

  const name = doctor.displayName ?? doctor.slug;
  const fee = formatPublicFee(doctor.consultationFeePaise);
  const specialityLabel =
    doctor.specialities.map((s) => s.speciality.name).join(", ") || "Doctor";
  const primary = doctor.locations[0] ?? null;
  const nextLabel = nextAvailableAt ? formatIstDateTime(nextAvailableAt) : null;
  const bookHref = `/book/${doctor.slug}`;
  const runningLate = activeRunningLate(doctor);
  const photoUrl = doctor.photoObjectKey
    ? `/api/v1/doctors/${encodeURIComponent(doctor.slug)}/photo`
    : null;

  const bookingCard = (
    <div className="flex flex-col gap-4 rounded-2xl border border-black/10 bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-neutral-600">Consultation fee</p>
          <p className="text-2xl font-semibold tracking-[-0.02em] text-neutral-950">
            {fee ?? "On request"}
          </p>
        </div>
        {doctor.offersTelemedicine ? (
          <ProfileBadge>
            <Video className="size-3.5" aria-hidden />
            Video consult
          </ProfileBadge>
        ) : null}
      </div>
      <div className="flex items-start gap-3 rounded-xl bg-[var(--db-brand-soft,#E7F1F0)] p-3.5">
        <CalendarClock className="mt-0.5 size-5 shrink-0 text-[var(--db-brand,#0F6E6A)]" aria-hidden />
        <div>
          <p className="text-sm font-semibold text-[var(--db-brand-ink,#0A4F4C)]">
            {nextLabel ? "Next available" : "Availability"}
          </p>
          <p className="text-sm text-neutral-800">
            {nextLabel ?? "Pick a day to see open times"}
          </p>
        </div>
      </div>
      <Link href={bookHref} className={`${bookButtonClass} w-full`}>
        Book appointment
      </Link>
      <p className="text-center text-xs text-neutral-500">
        Free for patients. Times shown in IST.
      </p>
    </div>
  );

  const reviewItems = reviews.results.slice(0, 5).map((r) => {
    const dto = toReviewDto(r);
    return {
      id: dto.id,
      rating: dto.rating,
      patientName: dto.patient.name,
      comment: dto.comment,
      replyText: r.replyText,
      replyFrom: name,
    };
  });

  return (
    <div
      className={`mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:pb-16 ${
        heroStyle === "editorial" ? "rounded-3xl bg-[#F8F4ED] px-4 sm:px-6" : ""
      } ${heroStyle === "compact" ? "max-w-3xl" : ""}`}
      data-landing-template={template?.key ?? "doctor-classic"}
    >
      <ViewBeacon kind="doctor" slug={doctor.slug} />
      <div
        className={`grid items-start gap-6 lg:gap-8 ${
          heroStyle === "split"
            ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
            : "lg:grid-cols-[minmax(0,1fr)_340px]"
        }`}
      >
        <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
          <header className="uv-fade-up flex flex-col gap-5 rounded-2xl border border-black/10 bg-white p-5 sm:flex-row sm:items-start sm:p-6">
            <ProfileAvatar initials={initialsOf(name)} photoUrl={photoUrl} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex items-start justify-between gap-3">
                <h1 className="font-sans text-2xl font-semibold leading-tight tracking-[-0.02em] text-neutral-950 sm:text-[29px]">
                  {name}
                </h1>
                {isOwner ? null : <SaveDoctorButton slug={doctor.slug} />}
              </div>
              {runningLate ? (
                <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                  <Clock3 className="size-3.5" aria-hidden />
                  Running about {runningLate} min late today
                </p>
              ) : null}
              <p className="text-[15px] text-neutral-700">{specialityLabel}</p>
              <div className="flex flex-wrap gap-2">
                <ProfileBadge tone="brand">
                  <BadgeCheck className="size-3.5" aria-hidden />
                  Verified
                </ProfileBadge>
                {doctor.yearsExperience != null ? (
                  <ProfileBadge>{doctor.yearsExperience}+ yrs experience</ProfileBadge>
                ) : null}
                {doctor.offersTelemedicine ? (
                  <ProfileBadge>
                    <Video className="size-3.5" aria-hidden />
                    Video consult
                  </ProfileBadge>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <RatingInline average={reviews.averageRating} count={reviews.count} />
                {fee ? (
                  <span className="text-sm text-neutral-700">
                    <span className="font-semibold text-neutral-950">{fee}</span>{fee === "Free" ? " consultation" : " fee"}
                  </span>
                ) : null}
                {primary ? (
                  <span className="inline-flex items-center gap-1 text-sm text-neutral-700">
                    <MapPin className="size-3.5" aria-hidden />
                    {primary.city}
                  </span>
                ) : null}
              </div>
            </div>
          </header>

          <div className="lg:hidden">{bookingCard}</div>

          <ProfileSection title="About">
            <p className="text-pretty text-[15px] leading-relaxed text-neutral-700">
              {doctor.bio?.trim() ||
                `${name} practises ${specialityLabel.toLowerCase()} and accepts bookings through ${branding.platformName}.`}
            </p>
            {doctor.languages.length > 0 ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-neutral-700">
                <Languages className="size-4 shrink-0 text-neutral-500" aria-hidden />
                Speaks {doctor.languages.join(", ")}
              </p>
            ) : null}
          </ProfileSection>

          {doctor.qualifications.length > 0 ? (
            <ProfileSection title="Qualifications">
              <ul className="flex flex-col gap-3">
                {doctor.qualifications.map((q) => (
                  <li key={q.id} className="flex items-start gap-3">
                    <GraduationCap className="mt-0.5 size-4 shrink-0 text-neutral-500" aria-hidden />
                    <span className="text-[15px] text-neutral-800">
                      <span className="font-semibold text-neutral-950">{q.degree}</span>
                      <span className="block text-sm text-neutral-600">
                        {q.institution}
                        {q.year ? `, ${q.year}` : ""}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </ProfileSection>
          ) : null}

          <ProfileSection title="Where to visit">
            {doctor.locations.length === 0 ? (
              <p className="text-sm text-neutral-600">Location shared at booking.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-black/5">
                {doctor.locations.map((l) => (
                  <li key={l.id} className="py-4 first:pt-0 last:pb-0">
                    <p className="text-[15px] font-semibold text-neutral-950">{l.name}</p>
                    <p className="mt-1 text-sm leading-relaxed text-neutral-600">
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
                        className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-[var(--db-brand,#0F6E6A)] underline-offset-4 hover:underline"
                      >
                        Get directions
                      </a>
                    ) : null}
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
                renderReport={(id) => <ReportReviewButton reviewId={id} kind="doctor" />}
              />
            </ProfileSection>
          ) : null}

          {isOwner ? (
            <div className="overflow-hidden rounded-2xl border border-black/10 bg-white">
              <PromoGallery
                slug={doctor.slug}
                titleName={name}
                brandName={branding.platformName}
                templates={PROMO_TEMPLATES}
                isOwner
                profilePath={`/doctor/${doctor.slug}`}
                promoApiBase={`/api/v1/doctors/${encodeURIComponent(doctor.slug)}/promo`}
                entityLabel="doctor"
              />
            </div>
          ) : null}
        </div>

        <aside className="sticky top-24 hidden lg:block" aria-label="Book an appointment">
          {bookingCard}
        </aside>
      </div>

      <ProfileBlocks
        templateSlug={DOCTOR_TEMPLATE_SLUG}
        vars={{ doctor: name, city: primary?.city ?? "", speciality: specialityLabel }}
      />

      <StickyBookBar
        primary={fee ?? "Fee on request"}
        secondary={nextLabel ? `Next ${nextLabel}` : null}
        href={bookHref}
        label="Book"
      />
    </div>
  );
}

export default async function PublicDoctorPage({
  params,
  searchParams,
}: Props) {
  // Resolve existence (and opt into dynamic rendering) before streaming so
  // unknown slugs return a true HTTP 404 instead of a soft 200.
  await connection();
  const { slug } = await params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) {
    await followOldSlug("doctor", slug, (s) => `/doctor/${s}`);
    notFound();
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-[var(--db-canvas,#F6F7F8)]">
      <AppHeader title="Doctor" backHref="/search" />
      <div className="hidden md:block">
        <SiteHeader compact variant="app" />
      </div>
      <main className="flex flex-1 flex-col">
        <Suspense
          fallback={
            <p className="px-4 py-12 text-neutral-600">Loading doctor…</p>
          }
        >
          <Content params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
