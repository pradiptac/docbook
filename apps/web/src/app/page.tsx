import { Suspense, cache, type ComponentType } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import {
  Baby,
  BadgeCheck,
  Bone,
  Brain,
  CalendarClock,
  Ear,
  Eye,
  HeartPulse,
  IndianRupee,
  Lock,
  MapPin,
  Smile,
  Sparkles,
  Stethoscope,
  Venus,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  getFrontpageCms,
  getHomeShowcaseDoctors,
  getHomeStats,
  listSpecialities,
  type HomeStatKey,
} from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { Translated } from "@/components/i18n/translated";
import { BrandedTranslated } from "@/components/i18n/branded-translated";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { TranslatedEmphasis } from "@/components/i18n/translated-emphasis";
import { SiteHeader } from "@/components/layout/site-header";
import { HomeSearchBar } from "@/components/marketing/home-search-bar";
import {
  CtaPulseLine,
  HeroBookingCard,
  HeroHeartPulse,
  StepIllustration,
} from "@/components/marketing/home-illustrations";
import { SiteFooterServer } from "@/components/marketing/site-footer-server";
import { SpecialityTicker } from "@/components/marketing/home-motion/speciality-ticker";
import { FlashlightGrid } from "@/components/marketing/home-motion/flashlight-grid";
import { AnimatedStats } from "@/components/marketing/home-motion/animated-stats";
import { DoctorCarousel } from "@/components/marketing/home-motion/doctor-carousel";
import { StepsProgress } from "@/components/marketing/home-motion/steps-progress";
import { Magnetic } from "@/components/marketing/home-motion/magnetic";
import { cmsWebPageJsonLd, metadataFromCmsPage } from "@/lib/cms-metadata";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const POPULAR_SPECIALITIES: Array<{ slug: string; icon: IconType }> = [
  { slug: "general-physician", icon: Stethoscope },
  { slug: "dermatology", icon: Sparkles },
  { slug: "pediatrics", icon: Baby },
  { slug: "gynecology", icon: Venus },
  { slug: "orthopedics", icon: Bone },
  { slug: "dentistry", icon: Smile },
  { slug: "ent", icon: Ear },
  { slug: "cardiology", icon: HeartPulse },
  { slug: "psychiatry", icon: Brain },
  { slug: "ophthalmology", icon: Eye },
];

const TOP_CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Chennai",
  "Hyderabad",
  "Kolkata",
  "Pune",
  "Ahmedabad",
];

const STEPS: Array<{
  title: MessageKey;
  body: MessageKey;
  art: "find" | "pick" | "confirm";
}> = [
  { title: "home.step1Title", body: "home.step1Body", art: "find" },
  { title: "home.step2Title", body: "home.step2Body", art: "pick" },
  { title: "home.step3Title", body: "home.step3Body", art: "confirm" },
];

const TRUST: Array<{ icon: IconType; label: MessageKey }> = [
  { icon: BadgeCheck, label: "home.trustVerified" },
  { icon: CalendarClock, label: "home.trustRealtime" },
  { icon: IndianRupee, label: "common.patientsAlwaysFree" },
  { icon: Lock, label: "home.trustPrivate" },
];

const loadSpecialities = cache(async () => {
  await connection();
  const rows = await listSpecialities(prisma);
  return rows.map((s) => ({ id: s.id, name: s.name, slug: s.slug }));
});

const loadFrontpage = cache(async () => {
  await connection();
  try {
    return await getFrontpageCms(prisma);
  } catch {
    return null;
  }
});

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadFrontpage();
  if (page?.status === "PUBLISHED") {
    return metadataFromCmsPage(page, { absoluteTitle: true });
  }
  return {
    alternates: { canonical: "/" },
  };
}

async function HeroSearch() {
  const specialities = await loadSpecialities();
  return <HomeSearchBar specialities={specialities} />;
}

async function PopularSpecialityTiles() {
  const all = await loadSpecialities();
  const bySlug = new Map(all.map((s) => [s.slug, s]));
  const picked = POPULAR_SPECIALITIES.flatMap(({ slug, icon }) => {
    const row = bySlug.get(slug);
    return row ? [{ ...row, icon }] : [];
  });
  const tiles =
    picked.length >= 4
      ? picked
      : all.slice(0, 10).map((s) => ({ ...s, icon: Stethoscope as IconType }));

  return (
    <FlashlightGrid>
      <ul className="db-stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(({ id, name, slug, icon: Icon }, i) => (
          <li key={id} className="db-flash" style={{ ["--i" as string]: i }}>
            <Link
              href={`/search?speciality=${encodeURIComponent(slug)}`}
              className="db-press group flex h-full min-h-[6.5rem] flex-col justify-between gap-4 rounded-2xl bg-[#E6F0FF] p-4 text-neutral-950 hover:bg-[#D9E8FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
            >
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-white text-[#1F4FB8] transition-transform duration-300 ease-out group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:transform-none">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="text-[15px] font-semibold leading-snug">
                {name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </FlashlightGrid>
  );
}

const STAT_LABELS: Record<HomeStatKey, MessageKey> = {
  doctors: "home.statDoctors",
  clinics: "home.statClinics",
  cities: "home.statCities",
  appointments: "home.statAppointments",
};

const loadStats = cache(async () => {
  await connection();
  try {
    return await getHomeStats(prisma);
  } catch {
    return [];
  }
});

const loadShowcaseDoctors = cache(async () => {
  await connection();
  try {
    return await getHomeShowcaseDoctors(prisma);
  } catch {
    return [];
  }
});

/** Specialities not already shown as tiles, as a moving strip under the hero. */
async function HomeTicker() {
  const all = await loadSpecialities();
  const tileSlugs = new Set(POPULAR_SPECIALITIES.map((p) => p.slug));
  const rest = all.filter((s) => !tileSlugs.has(s.slug));
  if (rest.length < 6) return null;
  return <SpecialityTicker items={rest} />;
}

/** "In numbers" band; hidden until the platform has numbers worth showing. */
async function HomeStatsBand() {
  const stats = await loadStats();
  if (stats.length === 0) return null;
  return (
    <section className="pb-16 sm:pb-20" data-reveal>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <h2 className="mb-8 font-sans text-2xl font-semibold tracking-[-0.02em] text-neutral-950 sm:text-[28px]">
          <BrandedTranslated id="home.statsTitle" />
        </h2>
        <AnimatedStats
          items={stats.map((s) => ({
            key: s.key,
            value: s.value,
            label: STAT_LABELS[s.key],
          }))}
        />
      </div>
    </section>
  );
}

/** Doctor carousel; needs at least three approved doctors to look like a row. */
async function HomeDoctors() {
  const doctors = await loadShowcaseDoctors();
  if (doctors.length < 3) return null;
  return (
    <section className="pb-16 sm:pb-20" data-reveal>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="-mb-12 max-w-[calc(100%-6.5rem)]">
          <h2 className="font-sans text-2xl font-semibold tracking-[-0.02em] text-neutral-950 sm:text-[28px]">
            <Translated id="home.meetDoctors" />
          </h2>
        </div>
        <DoctorCarousel doctors={doctors} />
      </div>
    </section>
  );
}

function SpecialityTilesSkeleton() {
  return (
    <ul
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      aria-hidden
    >
      {Array.from({ length: 10 }, (_, i) => (
        <li key={i} className="db-shimmer min-h-[6.5rem] rounded-2xl" />
      ))}
    </ul>
  );
}

function SectionHeading({
  title,
  action,
}: {
  title: MessageKey;
  action?: { href: string; label: MessageKey };
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <h2 className="font-sans text-2xl font-semibold tracking-[-0.02em] text-neutral-950 sm:text-[28px]">
        <Translated id={title} />
      </h2>
      {action ? (
        <Link
          href={action.href}
          className="shrink-0 text-sm font-medium text-neutral-700 underline-offset-4 hover:text-neutral-950 hover:underline"
        >
          <Translated id={action.label} />
        </Link>
      ) : null}
    </div>
  );
}

async function HomeCmsBody() {
  const page = await loadFrontpage();
  if (page?.status !== "PUBLISHED") return null;
  const published = page.publishedData as { bodyHtml?: string } | null;
  const html = published?.bodyHtml ?? page.bodyHtml ?? "";
  if (!html.trim()) return null;
  return (
    <section
      className="border-t border-black/5 bg-white/40 py-16 sm:py-20"
      data-reveal
    >
      <div
        className="prose prose-neutral mx-auto max-w-3xl px-4 text-[15px] leading-relaxed sm:px-6 [&_a]:underline [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold [&_p]:my-3"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </section>
  );
}

async function HomeJsonLd() {
  const page = await loadFrontpage();
  if (page?.status !== "PUBLISHED") return null;
  const jsonLd = cmsWebPageJsonLd(page);
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

/** Hero wordmark: the configured platform name (falls back to the i18n brand). */
async function HeroBrand() {
  const branding = await loadPlatformBranding();
  const name = branding.platformName?.trim();
  return name ? <>{name}</> : <Translated id="common.brand" />;
}

export default function HomePage() {
  return (
    <div className="relative flex min-h-full flex-1 flex-col bg-[#F8F4ED] text-neutral-950">
      <SiteHeader />
      <Suspense fallback={null}>
        <HomeJsonLd />
      </Suspense>

      <main className="flex flex-1 flex-col">
        <section
          id="search"
          className="relative isolate overflow-hidden scroll-mt-20"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10"
          >
            <div className="absolute left-[8%] top-[-6rem] size-[26rem] rounded-full bg-[radial-gradient(closest-side,#FFF0B3,transparent)] opacity-80 blur-2xl" />
            <div className="absolute right-[6%] top-[2rem] size-[24rem] rounded-full bg-[radial-gradient(closest-side,#FFD9E4,transparent)] opacity-80 blur-2xl" />
            <div className="absolute bottom-[-8rem] left-1/2 size-[30rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,#D8E7FF,transparent)] opacity-90 blur-2xl" />
          </div>

          {/* Side illustrations only where there is room beside the search bar. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 hidden xl:block"
          >
            <div className="db-hero-in-d2 absolute left-[max(2rem,calc(50%-37rem))] top-24 w-[11.5rem]">
              <HeroBookingCard className="db-ill-float h-auto w-full -rotate-3 drop-shadow-sm" />
            </div>
            <div className="db-hero-in-d2 absolute right-[max(1.5rem,calc(50%-38rem))] top-36 w-[13rem]">
              <HeroHeartPulse className="db-ill-float-slow h-auto w-full" />
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 px-4 pb-20 pt-14 text-center sm:gap-6 sm:px-6 sm:pb-24 sm:pt-20">
            <p className="db-hero-in font-sans text-[3.25rem] font-semibold leading-none tracking-[-0.045em] text-neutral-950 sm:text-7xl">
              <Suspense
                fallback={<span className="invisible">{"\u00a0"}</span>}
              >
                <HeroBrand />
              </Suspense>
            </p>
            <h1 className="db-hero-in-d1 max-w-2xl font-sans text-[32px] font-normal leading-[1.15] tracking-[-0.025em] text-balance text-neutral-900 sm:text-[42px]">
              <TranslatedEmphasis
                id="home.heroTitle"
                strongClassName="font-semibold text-neutral-950"
              />
            </h1>
            <p className="db-hero-in-d1 max-w-xl text-base text-pretty text-neutral-600 sm:text-lg">
              <Translated id="home.support" />
            </p>
            <div className="db-hero-in-d2 mt-2 w-full">
              <Suspense fallback={<HomeSearchBar specialities={[]} />}>
                <HeroSearch />
              </Suspense>
            </div>
          </div>
        </section>

        <div className="-mt-10 pb-4 sm:-mt-12">
          <Suspense fallback={null}>
            <HomeTicker />
          </Suspense>
        </div>

        <section className="py-16 sm:py-20" data-reveal>
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <SectionHeading
              title="home.popularSpecialities"
              action={{ href: "/search", label: "home.viewAll" }}
            />
            <Suspense fallback={<SpecialityTilesSkeleton />}>
              <PopularSpecialityTiles />
            </Suspense>
          </div>
        </section>

        <Suspense fallback={null}>
          <HomeStatsBand />
        </Suspense>

        <Suspense fallback={null}>
          <HomeDoctors />
        </Suspense>

        <section className="pb-16 sm:pb-20" data-reveal>
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <SectionHeading title="home.topCities" />
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {TOP_CITIES.map((city) => (
                <li key={city}>
                  <Link
                    href={`/search?city=${encodeURIComponent(city)}`}
                    className="flex min-h-14 items-center gap-3 rounded-2xl border border-black/10 bg-white px-4 py-3 text-[15px] font-medium text-neutral-900 transition-colors hover:border-black/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                  >
                    <MapPin
                      className="size-4 shrink-0 text-neutral-500"
                      aria-hidden
                    />
                    {city}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          className="border-y border-black/5 bg-white/50 py-16 sm:py-24"
          data-reveal
        >
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <SectionHeading title="home.howItWorks" />
            <StepsProgress
              steps={STEPS.map((step) => ({
                key: step.title,
                content: (
                  <>
                    <div className="mb-1 flex h-32 items-center justify-center rounded-2xl bg-[#F8F4ED] ring-1 ring-black/5">
                      <StepIllustration
                        kind={step.art}
                        className="h-24 w-auto"
                      />
                    </div>
                    <h3 className="font-sans text-lg font-semibold tracking-[-0.01em] text-neutral-950">
                      <Translated id={step.title} />
                    </h3>
                    <p className="max-w-xs text-[15px] leading-relaxed text-neutral-600">
                      <Translated id={step.body} />
                    </p>
                  </>
                ),
              }))}
            />
          </div>
        </section>

        <section className="py-12 sm:py-16" data-reveal>
          <ul className="mx-auto grid w-full max-w-6xl gap-x-6 gap-y-5 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
            {TRUST.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-start gap-3">
                <Icon
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  aria-hidden
                />
                <span className="text-[15px] leading-snug text-neutral-800">
                  <Translated id={label} />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <Suspense fallback={null}>
          <HomeCmsBody />
        </Suspense>

        <section className="px-4 pb-20 sm:px-6 sm:pb-24" data-reveal>
          <div className="relative isolate mx-auto w-full max-w-6xl overflow-hidden rounded-3xl bg-[#F1E8DA] px-6 py-14 text-center sm:px-12 sm:py-16">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10"
            >
              <div className="absolute -left-16 -top-24 size-80 rounded-full bg-[radial-gradient(closest-side,#FFE9A8,transparent)] opacity-70 blur-2xl" />
              <div className="absolute -bottom-28 -right-10 size-96 rounded-full bg-[radial-gradient(closest-side,#D8E7FF,transparent)] opacity-80 blur-2xl" />
              <CtaPulseLine className="absolute inset-x-0 bottom-5 h-16 w-full sm:bottom-8" />
            </div>
            <h2 className="mx-auto max-w-xl font-sans text-[28px] font-semibold leading-tight tracking-[-0.025em] text-balance text-neutral-950 sm:text-4xl">
              <Translated id="home.ctaTitle" />
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-base text-pretty text-neutral-700">
              <BrandedTranslated id="home.ctaBody" />
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Magnetic className="w-full sm:w-auto">
                <Link
                  href="/search"
                  className="inline-flex h-12 w-full items-center justify-center rounded-full bg-neutral-950 px-7 text-[15px] font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:w-auto"
                >
                  <Translated id="home.ctaFindDoctor" />
                </Link>
              </Magnetic>
              <Link
                href="/register/clinic"
                className="inline-flex h-12 w-full items-center justify-center rounded-full border border-black/15 bg-white px-7 text-[15px] font-semibold text-neutral-950 transition-colors hover:border-black/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:w-auto"
              >
                <Translated id="home.ctaRegisterClinic" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooterServer />
    </div>
  );
}
