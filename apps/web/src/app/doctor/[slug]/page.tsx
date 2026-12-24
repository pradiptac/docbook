import { Suspense } from "react";
import { ViewBeacon } from "@/components/engagement/view-beacon";
import { followOldSlug } from "@/lib/slug-redirect";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BadgeCheck, Building2, CalendarClock, Clock3, GraduationCap, House, Languages, MapPin, MessageSquareText, Video } from "lucide-react";
import { SaveDoctorButton } from "@/components/engagement/save-doctor-button";
import { prisma } from "@docbook/database";
import { ProfileBlocks } from "@/components/cms/profile-blocks";
import {
  PROMO_TEMPLATES,
  findNextAvailableSlot,
  DOCTOR_TEMPLATE_SLUG,
  getPublicDoctorBySlug,
  listDoctorReviews,
  publicThankYous,
  resolveLandingTemplate,
  toReviewDto,
  activeRunningLate,
  getDoctorProfileExtras,
  listSimilarDoctors,
  listDoctorAcceptedInsurers,
  listDoctorPlaces,
  type DoctorPlace,
  doctorOpinionOffer,
} from "@docbook/business-logic";
import { InsuranceChips } from "@/components/discovery/insurance-chips";
import { JsonLdScript } from "@/components/seo/json-ld";
import { absoluteUrl, physicianJsonLd } from "@/lib/structured-data";
import { ShareControl } from "@/components/profile/share-control";
import {
  AtAGlance,
  CareerTimeline,
  MembershipsAndAwards,
  ProfileFaq,
  SimilarDoctors,
} from "@/components/profile/profile-extras";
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
import { PublicThankYous } from "@/components/thanks/public-thank-yous";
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
  const primarySpeciality = doctor.specialities[0]?.speciality ?? null;
  const primaryCity = doctor.locations[0]?.city ?? null;
  const [reviews, extras, similar, acceptedInsurers, places] = await Promise.all([
    listDoctorReviews(prisma, slug),
    getDoctorProfileExtras(prisma, doctor.id),
    doctor.isDemo
      ? Promise.resolve([])
      : listSimilarDoctors(prisma, {
          doctorId: doctor.id,
          specialitySlug: primarySpeciality?.slug ?? null,
          city: primaryCity,
        }).catch(() => []),
    listDoctorAcceptedInsurers(prisma, doctor.id).catch(() => []),
    listDoctorPlaces(prisma, doctor.id).catch(() => [] as DoctorPlace[]),
  ]);
  const opinion = doctor.isDemo ? null : await doctorOpinionOffer(prisma, doctor.id).catch(() => null);
  const thanks = doctor.isDemo ? null : await publicThankYous(prisma, doctor.id).catch(() => null);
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
  const homeVisitAreas = doctor.offersHomeVisits ? doctor.homeVisitPincodes.length : 0;
  const homeVisitFee = homeVisitAreas ? formatPublicFee(doctor.homeVisitFeePaise ?? doctor.consultationFeePaise) : null;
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
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Consultation fee</p>
          <p className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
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
      {homeVisitAreas ? (
        <p className="flex items-center gap-2 rounded-xl bg-hue-peach-soft px-3.5 py-2.5 text-sm text-foreground">
          <House className="size-4 shrink-0 text-hue-peach" aria-hidden />
          <span>
            Home visits in {homeVisitAreas} area{homeVisitAreas === 1 ? "" : "s"}
            {homeVisitFee ? <span className="text-foreground/75"> · {homeVisitFee}</span> : null}
          </span>
        </p>
      ) : null}
      <div className="flex items-start gap-3 rounded-xl bg-brand-soft p-3.5">
        <CalendarClock className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <div>
          <p className="text-sm font-semibold text-brand-ink">
            {nextLabel ? "Next available" : "Availability"}
          </p>
          <p className="text-sm text-foreground/85">
            {nextLabel ?? "Pick a day to see open times"}
          </p>
        </div>
      </div>
      <Link href={bookHref} className={`${bookButtonClass} w-full`}>
        Book appointment
      </Link>
      {opinion ? (
        <Link
          href={`/patient/opinions?doctor=${doctor.id}`}
          className="flex items-center gap-3 rounded-xl bg-hue-lavender-soft px-3.5 py-2.5 text-sm transition-colors hover:bg-hue-lavender-soft/70"
        >
          <MessageSquareText className="size-4 shrink-0 text-hue-lavender" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-foreground">Ask for a written second opinion</span>
            <span className="block text-xs text-foreground/75">
              Share your reports · reply within {opinion.replyHours} hours · ₹{(opinion.feePaise / 100).toLocaleString("en-IN")}
            </span>
          </span>
        </Link>
      ) : null}
      <p className="text-center text-xs text-muted-foreground">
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

  const profilePath = `/doctor/${doctor.slug}`;
  const structured = physicianJsonLd({
    name,
    path: profilePath,
    specialities: doctor.specialities.map((s) => s.speciality.name),
    description: doctor.bio,
    image: photoUrl,
    address: primary
      ? {
          line1: primary.addressLine1,
          line2: primary.addressLine2,
          city: primary.city,
          state: primary.state,
          pinCode: primary.pinCode,
        }
      : null,
    feePaise: doctor.consultationFeePaise,
    averageRating: reviews.averageRating,
    reviewCount: reviews.count,
    languages: doctor.languages,
    faqs: extras.faqs,
  });

  return (
    <div
      className={`mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:pb-16 ${
        heroStyle === "editorial" ? "rounded-3xl bg-cream px-4 sm:px-6" : ""
      } ${heroStyle === "compact" ? "max-w-3xl" : ""}`}
      data-landing-template={template?.key ?? "doctor-classic"}
    >
      <ViewBeacon kind="doctor" slug={doctor.slug} />
      {doctor.isDemo ? null : <JsonLdScript data={structured} />}
      <div
        className={`grid items-start gap-6 lg:gap-8 ${
          heroStyle === "split"
            ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
            : "lg:grid-cols-[minmax(0,1fr)_340px]"
        }`}
      >
        <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
          <header className="uv-fade-up flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-start sm:p-6">
            <ProfileAvatar initials={initialsOf(name)} photoUrl={photoUrl} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex items-start justify-between gap-3">
                <h1 className="font-sans text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-[29px]">
                  {name}
                </h1>
                {isOwner ? null : <SaveDoctorButton slug={doctor.slug} />}
              </div>
              {runningLate ? (
                <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-info-soft px-3 py-1 text-xs font-medium text-info ring-1 ring-info/20">
                  <Clock3 className="size-3.5" aria-hidden />
                  Running about {runningLate} min late today
                </p>
              ) : null}
              <p className="text-[15px] text-foreground/75">{specialityLabel}</p>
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
                {homeVisitAreas ? (
                  <ProfileBadge>
                    <House className="size-3.5 text-hue-peach" aria-hidden />
                    Home visits in {homeVisitAreas} area{homeVisitAreas === 1 ? "" : "s"}
                  </ProfileBadge>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <RatingInline average={reviews.averageRating} count={reviews.count} />
                {fee ? (
                  <span className="text-sm text-foreground/75">
                    <span className="font-semibold text-foreground">{fee}</span>{fee === "Free" ? " consultation" : " fee"}
                  </span>
                ) : null}
                {primary ? (
                  <span className="inline-flex items-center gap-1 text-sm text-foreground/75">
                    <MapPin className="size-3.5" aria-hidden />
                    {primary.city}
                  </span>
                ) : null}
              </div>
              <div className="mt-2">
                <ShareControl
                  url={absoluteUrl(profilePath)}
                  title={name}
                  text={`${name}, ${specialityLabel}${primary ? ` in ${primary.city}` : ""}. Book on ${branding.platformName}:`}
                />
              </div>
            </div>
          </header>

          <AtAGlance
            yearsExperience={doctor.yearsExperience}
            video={doctor.offersTelemedicine}
            inClinic={doctor.locations.length > 0}
            feePaise={doctor.consultationFeePaise}
            languages={doctor.languages}
          />

          <div className="lg:hidden">{bookingCard}</div>

          <ProfileSection title="About">
            <p className="text-pretty text-[15px] leading-relaxed text-foreground/75">
              {doctor.bio?.trim() ||
                `${name} practises ${specialityLabel.toLowerCase()} and accepts bookings through ${branding.platformName}.`}
            </p>
            {doctor.languages.length > 0 ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-foreground/75">
                <Languages className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                Speaks {doctor.languages.join(", ")}
              </p>
            ) : null}
          </ProfileSection>

          {doctor.qualifications.length > 0 ? (
            <ProfileSection title="Qualifications">
              <ul className="flex flex-col gap-3">
                {doctor.qualifications.map((q) => (
                  <li key={q.id} className="flex items-start gap-3">
                    <GraduationCap className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="text-[15px] text-foreground/85">
                      <span className="font-semibold text-foreground">{q.degree}</span>
                      <span className="block text-sm text-muted-foreground">
                        {q.institution}
                        {q.year ? `, ${q.year}` : ""}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </ProfileSection>
          ) : null}

          {acceptedInsurers.length > 0 ? (
            <ProfileSection title="Insurance accepted">
              <InsuranceChips insurers={acceptedInsurers} />
            </ProfileSection>
          ) : null}

          <CareerTimeline extras={extras} />
          <MembershipsAndAwards extras={extras} />

          <ProfileSection title={places.length > 1 ? `Where to visit · ${places.length} places` : "Where to visit"}>
            {places.length === 0 ? (
              <p className="text-sm text-muted-foreground">Location shared at booking.</p>
            ) : (
              <PlacesList places={places} doctorSlug={doctor.slug} />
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

          {thanks ? <PublicThankYous count={thanks.count} notes={thanks.notes} /> : null}

          <ProfileFaq faqs={extras.faqs} />

          {primarySpeciality && primaryCity ? (
            <SimilarDoctors doctors={similar} city={primaryCity} speciality={primarySpeciality.name} />
          ) : null}

          {isOwner ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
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
    <div className="flex min-h-full flex-1 flex-col bg-canvas">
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
          <Content params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

/** Own chambers and linked clinics, each with its address, hours, fee and a booking link. */
function PlacesList({ places, doctorSlug }: { places: DoctorPlace[]; doctorSlug: string }) {
  return (
    <ul className="flex flex-col gap-3">
      {places.map((p) => {
        const fee = formatPublicFee(p.feePaise);
        const bookHref = `/book/${doctorSlug}?${p.kind === "chamber" ? "locationId" : "associationId"}=${encodeURIComponent(p.id)}`;
        return (
          <li key={`${p.kind}-${p.id}`} className="flex gap-3 rounded-2xl border border-border/70 p-4">
            <span
              aria-hidden
              className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${
                p.kind === "chamber" ? "bg-hue-teal-soft text-hue-teal" : "bg-hue-sky-soft text-hue-sky"
              }`}
            >
              {p.kind === "chamber" ? <House className="size-5" /> : <Building2 className="size-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="text-[15px] font-semibold text-foreground">
                  {p.clinic ? (
                    <Link href={`/clinic/${p.clinic.slug}`} className="hover:underline">
                      {p.clinic.name}
                    </Link>
                  ) : (
                    p.name
                  )}
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    p.kind === "chamber" ? "bg-hue-teal-soft text-hue-teal" : "bg-hue-sky-soft text-hue-sky"
                  }`}
                >
                  {p.kind === "chamber" ? "Own chamber" : "Clinic"}
                </span>
              </div>
              {p.clinic && p.name !== p.clinic.name ? (
                <p className="mt-0.5 text-sm text-muted-foreground">{p.name}</p>
              ) : null}
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {p.addressLine1}
                {p.addressLine2 ? `, ${p.addressLine2}` : ""}, {p.city}, {p.state} {p.pinCode}
              </p>
              {p.hours || fee ? (
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground">
                  {p.hours ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 className="size-4 text-hue-amber" aria-hidden />
                      {p.hours}
                    </span>
                  ) : null}
                  {fee ? <span className="text-muted-foreground">Fee {fee}</span> : null}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                {p.bookable ? (
                  <Link
                    href={bookHref}
                    className="inline-flex min-h-10 items-center text-sm font-semibold text-brand underline-offset-4 hover:underline"
                  >
                    Book here
                  </Link>
                ) : null}
                {p.mapsUrl ? (
                  <a
                    href={p.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand underline-offset-4 hover:underline"
                  >
                    <MapPin className="size-4" aria-hidden />
                    Get directions
                  </a>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
