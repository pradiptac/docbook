import { Suspense, type CSSProperties } from "react";
import { ViewBeacon } from "@/components/engagement/view-beacon";
import { followOldSlug } from "@/lib/slug-redirect";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Clock3, MessageSquareText, Star } from "lucide-react";
import { SaveDoctorButton } from "@/components/engagement/save-doctor-button";
import { prisma } from "@docbook/database";
import { ProfileBlocks } from "@/components/cms/profile-blocks";
import {
  PROMO_TEMPLATES,
  findNextAvailableSlot,
  listAvailableSlots,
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
  CareerTimeline,
  MembershipsAndAwards,
  ProfileFaq,
  SimilarDoctors,
} from "@/components/profile/profile-extras";
import { getCurrentUserContext } from "@/lib/session";
import { formatPublicFee, formatIstDateTime, initialsOf, nextIstDateKeys } from "@/lib/format-ist";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { AppHeader } from "@/components/layout/app-header";
import { SiteHeader } from "@/components/layout/site-header";
import {
  ProfileAvatar,
  ProfileSection,
  StickyBookBar,
} from "@/components/profile/profile-parts";
import { DoctorBooking, type BookingDay, type BookingWhere } from "@/components/profile/doctor-booking";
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

  const bookable = places.filter((p) => p.bookable);
  const where = bookingChoices(bookable, {
    video: doctor.offersTelemedicine,
    feePaise: doctor.consultationFeePaise,
    homeVisit: homeVisitAreas > 0 ? { feePaise: doctor.homeVisitFeePaise ?? doctor.consultationFeePaise } : null,
  });
  const days = where.length > 0 ? await comingDays(doctor.slug, where[0]) : [];
  const reviewItems = reviews.results.slice(0, 6).map((r) => ({ ...toReviewDto(r), replyText: r.replyText }));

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

  const about = (
    <div className="flex flex-col gap-6 text-sm leading-relaxed text-foreground/80">
      <section>
        <h2 className="mb-1.5 font-sans text-[15px] font-semibold text-foreground">About</h2>
        <p className="text-pretty">
          {doctor.bio?.trim() || `${name} practises ${specialityLabel.toLowerCase()} and accepts bookings through ${branding.platformName}.`}
        </p>
      </section>
      {doctor.languages.length > 0 ? (
        <section>
          <h2 className="mb-1.5 font-sans text-[15px] font-semibold text-foreground">Speaks</h2>
          <p>{doctor.languages.join(", ")}</p>
        </section>
      ) : null}
      {doctor.qualifications.length > 0 ? (
        <section>
          <h2 className="mb-1.5 font-sans text-[15px] font-semibold text-foreground">Qualifications</h2>
          <ul className="flex flex-col gap-1.5">
            {doctor.qualifications.map((q) => (
              <li key={q.id}>{[q.degree, [q.institution, q.year].filter(Boolean).join(", ")].filter(Boolean).join(", ")}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {homeVisitAreas ? (
        <section>
          <h2 className="mb-1.5 font-sans text-[15px] font-semibold text-foreground">Home visits</h2>
          <p>
            In {homeVisitAreas} area{homeVisitAreas === 1 ? "" : "s"}
            {homeVisitFee ? `, ${homeVisitFee}` : ""}
          </p>
        </section>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-1 flex-col bg-card dark:bg-background" data-landing-template={template?.key ?? "doctor-classic"}>
      <ViewBeacon kind="doctor" slug={doctor.slug} />
      {doctor.isDemo ? null : <JsonLdScript data={structured} />}
      <div
        className="db-doc grid flex-1 pb-28 lg:pb-0"
        style={{ "--doc-panel": heroStyle === "split" ? "26rem" : heroStyle === "compact" ? "17rem" : "20rem" } as CSSProperties}
      >
        <aside className={`db-doc-panel px-4 py-6 sm:px-6 lg:py-10 ${heroStyle === "editorial" ? "bg-cream" : "bg-brand-soft"}`}>
          <div className="flex flex-col gap-6 lg:sticky lg:top-24">
            <header className="uv-fade-up flex items-start gap-4 lg:flex-col">
              <ProfileAvatar initials={initialsOf(name)} photoUrl={photoUrl} square solid />
              <div className="flex min-w-0 flex-col gap-1.5">
                <h1 className="font-sans text-2xl leading-tight font-semibold tracking-[-0.03em] text-balance text-foreground lg:text-[32px]">
                  {name}
                </h1>
                <p className="text-[15px] text-foreground/85">{specialityLabel}</p>
                <p className="text-sm text-foreground/80">
                  Verified{doctor.yearsExperience != null ? `, with ${doctor.yearsExperience}+ years of experience` : ""}
                </p>
                {reviews.count > 0 && reviews.averageRating != null ? (
                  <p className="flex items-center gap-1 text-sm text-foreground/80">
                    <Star className="size-3.5 fill-hue-amber text-hue-amber" aria-hidden />
                    <span className="font-semibold text-hue-amber">{reviews.averageRating.toFixed(1)}</span> from {reviews.count} review
                    {reviews.count === 1 ? "" : "s"}
                  </p>
                ) : null}
                {runningLate ? (
                  <p className="flex items-center gap-1.5 text-sm font-medium text-info">
                    <Clock3 className="size-4" aria-hidden />
                    Running about {runningLate} min late today
                  </p>
                ) : null}
              </div>
            </header>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 [&>div]:contents">
              {isOwner ? null : <SaveDoctorButton slug={doctor.slug} />}
              <ShareControl
                url={absoluteUrl(profilePath)}
                title={name}
                text={`${name}, ${specialityLabel}${primary ? ` in ${primary.city}` : ""}. Book on ${branding.platformName}:`}
              />
            </div>
            <div className="hidden lg:block">{about}</div>
          </div>
        </aside>

        <div className="db-doc-main flex min-w-0 flex-col gap-10 px-4 py-6 sm:px-6 lg:gap-12 lg:py-10 lg:pl-12">
          <div className="flex flex-col gap-5">
            {where.length > 0 ? (
              <DoctorBooking slug={doctor.slug} where={where} initialDays={days} nextLabel={nextLabel} />
            ) : (
              <section id="book" className="flex flex-col items-start gap-3">
                <h2 className="font-sans text-2xl font-semibold tracking-[-0.02em]">Book a consultation</h2>
                <p className="text-sm text-foreground/75">This doctor has not opened online booking yet.</p>
              </section>
            )}
            {opinion ? (
              <Link
                href={`/patient/opinions?doctor=${doctor.id}`}
                className="flex w-fit items-center gap-3 rounded-xl bg-hue-lavender-soft px-4 py-2.5 text-sm transition-colors hover:bg-hue-lavender-soft/70"
              >
                <MessageSquareText className="size-4 shrink-0 text-hue-lavender" aria-hidden />
                <span className="min-w-0">
                  <span className="block font-medium text-foreground">Ask for a written second opinion</span>
                  <span className="block text-xs text-foreground/75">
                    Share your reports · reply within {opinion.replyHours} hours · ₹{(opinion.feePaise / 100).toLocaleString("en-IN")}
                  </span>
                </span>
              </Link>
            ) : null}
          </div>

          <div className="lg:hidden">{about}</div>

          <ProfileSection title="Where to visit">
            {places.length === 0 ? (
              <p className="text-sm text-muted-foreground">Location shared at booking.</p>
            ) : (
              <PlacesList places={places} doctorSlug={doctor.slug} />
            )}
          </ProfileSection>

          {reviewItems.length > 0 ? (
            <ProfileSection title="Patient reviews">
              <ul className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
                {reviewItems.map((r) => (
                  <li key={r.id} className="flex flex-col items-start gap-1 text-sm">
                    <p className="font-semibold text-foreground">{r.patient.name}</p>
                    <p className="flex items-center gap-1 text-foreground/80">
                      <Star className="size-3.5 fill-hue-amber text-hue-amber" aria-hidden />
                      <span className="font-semibold text-hue-amber">{r.rating}</span> out of 5
                    </p>
                    {r.comment ? <p className="leading-relaxed text-foreground/85">{r.comment}</p> : null}
                    {r.replyText ? (
                      <div className="mt-1 rounded-xl bg-brand-soft px-3.5 py-2.5">
                        <p className="text-xs font-semibold text-brand-ink">Reply from {name}</p>
                        <p className="mt-0.5 leading-relaxed text-foreground/80">{r.replyText}</p>
                      </div>
                    ) : null}
                    <ReportReviewButton reviewId={r.id} kind="doctor" />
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

          <ProfileBlocks
            templateSlug={DOCTOR_TEMPLATE_SLUG}
            vars={{ doctor: name, city: primary?.city ?? "", speciality: specialityLabel }}
          />
        </div>
      </div>

      <StickyBookBar
        primary={fee ?? "Fee on request"}
        secondary={nextLabel ? `Next ${nextLabel}` : null}
        href={bookHref}
        label="Book"
      />
    </div>
  );
}

const STRIP_DAYS = 7;

/** The "Where" choices: each bookable place, then video and home visits when offered. */
function bookingChoices(
  places: DoctorPlace[],
  extra: { video: boolean; feePaise: number | null; homeVisit: { feePaise: number | null } | null },
): BookingWhere[] {
  const labels = places.map((p) => `${p.clinic?.name ?? "Chamber"}, ${p.city}`);
  const out: BookingWhere[] = places.map((p, i) => ({
    key: `${p.kind}-${p.id}`,
    // Two places that read the same get their own names.
    label: labels.filter((l) => l === labels[i]).length > 1 ? `${p.name}, ${p.city}` : labels[i],
    query: p.kind === "chamber" ? { locationId: p.id } : { associationId: p.id },
    feePaise: p.feePaise,
  }));
  const first = out[0];
  if (!first) return [];
  if (extra.video) out.push({ ...first, key: "video", label: "Video consult", modality: "TELEMEDICINE" });
  if (extra.homeVisit) out.push({ ...first, key: "home", label: "Home visit", modality: "HOME_VISIT", feePaise: extra.homeVisit.feePaise });
  return out;
}

/** Free times at one place for the next few days. A place without hours gives empty days. */
async function comingDays(slug: string, where: BookingWhere): Promise<BookingDay[]> {
  return Promise.all(
    nextIstDateKeys(STRIP_DAYS).map(async (date) => {
      const res = await listAvailableSlots(prisma, { doctorSlug: slug, date, ...where.query }).catch(() => null);
      return { date, slots: (res?.slots ?? []).map((s) => ({ startsAt: s.startsAt, feePaise: s.feePaise })) };
    }),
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

/** Own chambers and linked clinics, each with its address, hours, fee and links. */
function PlacesList({ places, doctorSlug }: { places: DoctorPlace[]; doctorSlug: string }) {
  const link = "inline-flex min-h-8 items-center text-sm font-semibold text-brand underline underline-offset-4 hover:decoration-2";
  return (
    <ul className="-my-4 divide-y divide-border">
      {places.map((p) => {
        const fee = formatPublicFee(p.feePaise);
        const bookHref = `/book/${doctorSlug}?${p.kind === "chamber" ? "locationId" : "associationId"}=${encodeURIComponent(p.id)}`;
        const branch = p.clinic && p.name !== p.clinic.name ? `${p.name}, ` : "";
        return (
          <li
            key={`${p.kind}-${p.id}`}
            className="grid gap-x-6 gap-y-2 py-4 text-sm sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto]"
          >
            <div className="min-w-0">
              <p className="font-semibold text-foreground">
                {p.clinic ? (
                  <Link href={`/clinic/${p.clinic.slug}`} className="hover:underline">
                    {p.clinic.name}
                  </Link>
                ) : (
                  p.name
                )}
              </p>
              <p className="mt-0.5 leading-relaxed text-foreground/80">
                {branch}
                {p.addressLine1}
                {p.addressLine2 ? `, ${p.addressLine2}` : ""}, {p.city}, {p.state} {p.pinCode}
              </p>
            </div>
            <div className="leading-relaxed text-foreground/80">
              {p.hours ? <p>{p.hours}</p> : null}
              {fee ? <p>{fee}</p> : null}
            </div>
            <div className="flex flex-wrap items-start gap-x-4">
              {p.bookable ? (
                <Link href={bookHref} className={link}>
                  Book here
                </Link>
              ) : null}
              {p.mapsUrl ? (
                <a href={p.mapsUrl} target="_blank" rel="noreferrer" className={link}>
                  Get directions
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
