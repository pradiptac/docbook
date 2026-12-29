import { HUE_TILE, hueFor } from "@/lib/hues";
import { BgVideo } from "./bg-video";
import { HeroScene } from "./hero-scene";
import { Suspense, cache, type ComponentType, type ReactNode } from "react";
import { SPOT_FOR_SPECIALITY } from "@/components/illustrations/medical-spots";
import { connection } from "next/server";
import Link from "next/link";
import {
  Baby,
  BadgeCheck,
  CalendarCheck,
  Bone,
  Brain,
  CalendarClock,
  Check,
  Ear,
  Eye,
  HeartPulse,
  IndianRupee,
  Lock,
  MapPin,
  Minus,
  Smile,
  Sparkles,
  Star,
  Stethoscope,
  Venus,
  X,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  getAppLinkSmsConfig,
  getHomeShowcaseDoctors,
  getHomeStats,
  getTrustCounters,
  listDirectoryCities,
  listSpecialities,
  visibleTrustCounters,
  type HomeStatKey,
  type TrustCounterKey,
} from "@docbook/business-logic";
import type { CmsImageValue, CmsLinkValue, Section } from "@docbook/business-logic/page-builder";
import type { MessageKey } from "@docbook/i18n";
import { cn } from "@/lib/utils";
import { Translated } from "@/components/i18n/translated";
import { HomeSearchBar } from "@/components/marketing/home-search-bar";
import { AppLinkSmsForm } from "@/components/marketing/app-link-sms-form";
import { CtaPulseLine, StepIllustration } from "@/components/marketing/home-illustrations";
import { SpecialityTicker } from "@/components/marketing/home-motion/speciality-ticker";
import { FlashlightGrid } from "@/components/marketing/home-motion/flashlight-grid";
import { AnimatedStats } from "@/components/marketing/home-motion/animated-stats";
import { DoctorCarousel } from "@/components/marketing/home-motion/doctor-carousel";
import { StepsProgress } from "@/components/marketing/home-motion/steps-progress";
import { Magnetic } from "@/components/marketing/home-motion/magnetic";
import { AppStoreButtons } from "@/components/marketing/store-buttons";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { CmsHtml, CmsText } from "./cms-text";
import { CmsIcon } from "./cms-icons";
import { ManualStats } from "./manual-stats";
import { AnnouncementBar, VideoPlayer, type VideoSource } from "./cms-client";
import { HeroBookingPreview } from "@/components/marketing/hero-booking-preview";
import { CareJourney } from "@/components/marketing/care-journey";
import { MedicalArt, type MedicalArtName } from "@/components/illustrations/medical-art";
import { CmsSlider } from "./cms-slider";
import { MedicalMotion } from "@/components/illustrations/medical-motion";
import { MOTION_NAMES, type MotionName } from "@/components/illustrations/medical-motion-names";
import { MedicalBand } from "./medical-band";
import { HeroFloatingIcons, HeroMedicalBackdrop } from "./hero-medical";
import { LocationPrompt } from "@/components/marketing/location-prompt";
import { MedicalSpot, type MedicalSpotName } from "@/components/illustrations/medical-spots";
import { SectionHeading, SectionShell, hasText, type RenderCtx } from "./section-shell";
import { LeadFormSection, LogoWall, Pricing, Testimonials } from "./sections-extra";
import { CareNeeds, ProviderBand } from "./sections-care";
import { ConsultTiles } from "./sections-consult";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type Item = Record<string, unknown>;

// ── helpers ─────────────────────────────────────────────────────────────

const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const items = (v: unknown): Item[] => (Array.isArray(v) ? (v as Item[]) : []);
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" && v ? [v] : [];
function image(v: unknown): CmsImageValue | null {
  const i = v as CmsImageValue | null;
  return i && typeof i === "object" && typeof i.url === "string" && i.url ? i : null;
}
function link(v: unknown): CmsLinkValue | null {
  const l = v as CmsLinkValue | null;
  return l && typeof l === "object" && typeof l.href === "string" && l.href ? l : null;
}

function CmsImg({
  img,
  className,
  sizes,
  priority,
}: {
  img: CmsImageValue;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    // CMS images are already resized WebP from our own upload route.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={img.url}
      alt={img.alt}
      width={img.width || undefined}
      height={img.height || undefined}
      sizes={sizes}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={className}
      style={{ objectPosition: `${img.focalX ?? 50}% ${img.focalY ?? 50}%` }}
    />
  );
}

function CmsButton({
  value,
  fallbackKey,
  fallbackHref,
  variant,
  ctx,
}: {
  value: unknown;
  fallbackKey?: MessageKey;
  fallbackHref?: string;
  variant: "primary" | "ghost";
  ctx: RenderCtx;
}) {
  const l = link(value);
  const href = l?.href || fallbackHref;
  if (!href) return null;
  const labelEmpty = !l || !hasText(l.label);
  if (labelEmpty && !fallbackKey) return null;
  return (
    <Link href={href} className={cn("cms-btn w-full sm:w-auto", variant === "primary" ? "cms-btn-primary" : "cms-btn-ghost")}>
      <CmsText value={l?.label} fallbackKey={fallbackKey} brand={ctx.brand} />
    </Link>
  );
}

// ── data loaders (request-scoped) ───────────────────────────────────────

const loadSpecialities = cache(async () => {
  await connection();
  try {
    const rows = await listSpecialities(prisma);
    return rows.map((s) => ({ id: s.id, name: s.name, slug: s.slug }));
  } catch {
    return [];
  }
});

const loadStats = cache(async () => {
  await connection();
  try {
    return await getHomeStats(prisma);
  } catch {
    return [];
  }
});

const loadTrust = cache(async () => {
  await connection();
  try {
    return await getTrustCounters(prisma);
  } catch {
    return null;
  }
});

const loadDoctors = cache(async (key: string) => {
  await connection();
  const f = JSON.parse(key) as { limit: number; specialitySlug?: string; city?: string; slugs?: string[] };
  try {
    return await getHomeShowcaseDoctors(prisma, f.limit, f);
  } catch {
    return [];
  }
});

const POPULAR: Array<{ slug: string; icon: IconType }> = [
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
const ICON_BY_SLUG = new Map(POPULAR.map((p) => [p.slug, p.icon]));

// ── Hero ────────────────────────────────────────────────────────────────

async function HeroSearch() {
  return <HomeSearchBar specialities={await loadSpecialities()} />;
}

function TrustChips({ dark, center }: { dark?: boolean; center?: boolean }) {
  const chips: Array<{ icon: IconType; label: MessageKey; hue: string }> = [
    { icon: BadgeCheck, label: "home.chipVerified", hue: "bg-hue-teal-soft text-hue-teal" },
    { icon: CalendarClock, label: "home.chipLiveSlots", hue: "bg-hue-sky-soft text-hue-sky" },
    { icon: IndianRupee, label: "home.chipFree", hue: "bg-hue-amber-soft text-hue-amber" },
  ];
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-5 gap-y-2", center && "justify-center")}>
      {chips.map(({ icon: Icon, label, hue }) => (
        <li
          key={label}
          className={cn("inline-flex items-center gap-2 text-sm", dark ? "text-white/80" : "text-[var(--cms-muted)]")}
        >
          <span className={cn("inline-flex size-6 items-center justify-center rounded-full", dark ? "bg-white/15 text-white" : hue)}>
            <Icon className="size-3.5" aria-hidden />
          </span>
          <Translated id={label} />
        </li>
      ))}
    </ul>
  );
}

function HeroCopy({ s, ctx, center, dark }: { s: Section; ctx: RenderCtx; center: boolean; dark?: boolean }) {
  const p = s.props;
  const showSearch = bool(p.showSearch, true);
  return (
    <div className={cn("flex w-full flex-col gap-5 sm:gap-6", center ? "items-center text-center" : "items-start text-left")}>
      {dark && bool(p.showBrand, true) ? (
        <p className={cn("db-hero-in font-sans text-[3rem] font-semibold leading-none tracking-[-0.045em] sm:text-7xl", dark ? "text-white" : "text-[var(--cms-ink)]")}>
          {ctx.brand}
        </p>
      ) : null}
      {hasText(p.eyebrow) ? (
        <span className={cn("db-hero-in inline-flex items-center gap-2 text-sm font-medium", dark ? "text-white/85" : "text-[var(--cms-accent-ink)]")}>
          <HeartPulse className="size-4" strokeWidth={1.75} aria-hidden />
          <CmsText value={p.eyebrow} />
        </span>
      ) : null}
      <h1 className={cn("db-hero-in-d1 max-w-2xl font-sans text-[34px] font-normal leading-[1.12] tracking-[-0.025em] text-balance sm:text-[48px]", dark ? "text-white" : "text-[var(--cms-ink)]")}>
        <CmsText
          value={p.headline}
          fallbackKey="home.heroTitle"
          brand={ctx.brand}
          emphasis
          strongClassName={dark ? "font-semibold text-white" : "font-semibold text-[var(--cms-accent-ink)]"}
        />
      </h1>
      <p className={cn("db-hero-in-d1 max-w-xl text-base text-pretty sm:text-lg", dark ? "text-white/80" : "text-[var(--cms-muted)]")}>
        <CmsText value={p.subheadline} fallbackKey="home.support" brand={ctx.brand} />
      </p>
      {showSearch ? (
        <div data-hero-search className="db-hero-in-d2 mt-1 w-full max-w-3xl">
          <Suspense fallback={<HomeSearchBar specialities={[]} />}>
            <HeroSearch />
          </Suspense>
        </div>
      ) : null}
      {showSearch && bool(p.askLocation, true) ? <LocationPrompt dark={dark} /> : null}
      {!showSearch || link(p.secondaryCta) ? (
        <div className={cn("db-hero-in-d2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row", center && "justify-center")}>
          {!showSearch ? <CmsButton value={p.primaryCta} fallbackKey="home.ctaFindDoctor" fallbackHref="/search" variant="primary" ctx={ctx} /> : null}
          <CmsButton value={p.secondaryCta} variant="ghost" ctx={ctx} />
        </div>
      ) : null}
      {bool(p.showTrustChips, true) ? (
        <div className="db-hero-in-d2">
          <TrustChips dark={dark} center={center} />
        </div>
      ) : null}
    </div>
  );
}

function HeroBackdrop({ s }: { s: Section }) {
  const backdrop = str(s.props.backdrop, "medical");
  if (backdrop === "plain") return null;
  if (backdrop === "plus") return <div aria-hidden className="cms-care-pattern pointer-events-none absolute inset-0 -z-10" />;
  return <HeroMedicalBackdrop />;
}

/** The right-hand side of the care hero: booking preview, a care animation or a picture. */
function HeroVisual({ s }: { s: Section }) {
  const visual = str(s.props.visual, "booking");
  if (visual === "motion") {
    const name = str(s.props.motion, "heartbeat") as MotionName;
    return (
      <div className="cms-rounded bg-[var(--cms-accent-soft)]/70 p-6 ring-1 ring-[var(--cms-accent)]/10">
        <MedicalMotion name={(MOTION_NAMES as readonly string[]).includes(name) ? name : "heartbeat"} className="mx-auto aspect-square w-full max-w-[22rem]" />
      </div>
    );
  }
  if (visual === "art") {
    return (
      <div className="cms-rounded bg-[var(--cms-accent-soft)]/70 p-6 ring-1 ring-[var(--cms-accent)]/10">
        <MedicalArt name={str(s.props.art, "doctor") as MedicalArtName} className="mx-auto aspect-square w-full max-w-[22rem]" />
      </div>
    );
  }
  return <HeroBookingPreview />;
}

function Hero({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const variant = str(s.props.variant, "care");
  const parallax = s.design.animation === "parallax";
  if (variant === "video") {
    const src = str(s.props.videoUrl);
    const poster = image(s.props.poster);
    return (
      <SectionShell section={s} ctx={ctx} className="isolate overflow-hidden bg-[#0f2e2c]" bleed>
        {src.endsWith(".mp4") || src.endsWith(".webm") ? (
          <BgVideo className="absolute inset-0 -z-20 size-full object-cover" src={src} poster={poster?.url} />
        ) : poster ? (
          <CmsImg img={poster} priority className="absolute inset-0 -z-20 size-full object-cover" />
        ) : null}
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(11_60_56/0.72),rgb(15_46_44/0.85))]" />
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
          <HeroCopy s={s} ctx={ctx} center dark />
        </div>
      </SectionShell>
    );
  }
  if (variant === "scene") {
    const own = image(s.props.image);
    const video = str(s.props.videoUrl);
    const playable = video.endsWith(".mp4") || video.endsWith(".webm");
    return (
      <SectionShell section={s} ctx={ctx} className="cms-scene-hero isolate overflow-hidden" bleed>
        <HeroScene
          photo={own ?? undefined}
          video={playable ? video : undefined}
          motion={bool(s.props.sceneMotion, true) && s.design.animation !== "none"}
          card={bool(s.props.sceneCard, true)}
          objects={items(s.props.sceneObjects).map((it) => ({ object: str(it.object, "heart"), url: image(it.image)?.url }))}
        />
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="xl:max-w-[36rem]">
            <HeroCopy s={s} ctx={ctx} center={false} />
          </div>
        </div>
      </SectionShell>
    );
  }
  if (variant === "gradient") {
    return (
      <SectionShell section={s} ctx={ctx} className="isolate overflow-hidden" bleed>
        <HeroBackdrop s={s} />
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
          <HeroCopy s={s} ctx={ctx} center />
        </div>
      </SectionShell>
    );
  }
  // "care" (default) and "split": copy and search on the left, the booking
  // preview (or the uploaded photo) on the right.
  const img = variant === "split" ? image(s.props.image) : null;
  return (
    <SectionShell section={s} ctx={ctx} className="isolate overflow-hidden" bleed>
      <HeroBackdrop s={s} />
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,26rem)] lg:gap-16">
        <HeroCopy s={s} ctx={ctx} center={false} />
        <div className={cn("db-hero-in-d2 relative", parallax && "cms-parallax-art")}>
          {bool(s.props.floatingIcons, true) ? <HeroFloatingIcons /> : null}
          {img ? (
            <CmsImg img={img} priority sizes="(min-width: 1024px) 416px, 100vw" className="aspect-[4/5] w-full cms-rounded object-cover shadow-[0_24px_48px_-24px_rgb(15_42_40/0.28)]" />
          ) : (
            <HeroVisual s={s} />
          )}
        </div>
      </div>
    </SectionShell>
  );
}

// ── Live data ───────────────────────────────────────────────────────────

function Announcement({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  if (!hasText(s.props.text)) return null;
  const l = link(s.props.link);
  return (
    <SectionShell section={s} ctx={ctx}>
      <AnnouncementBar
        id={s.id}
        text={s.props.text}
        link={l ? { href: l.href, label: l.label } : null}
        tone={str(s.props.tone, "info") as "info"}
        dismissible={bool(s.props.dismissible, true)}
        preview={ctx.preview}
      />
    </SectionShell>
  );
}

async function TickerInner({ s }: { s: Section }) {
  const all = await loadSpecialities();
  const source = str(s.props.source, "rest");
  let list = all;
  if (source === "rest") {
    const tiles = new Set(POPULAR.map((p) => p.slug));
    list = all.filter((x) => !tiles.has(x.slug));
  } else if (source === "custom") {
    const pick = new Set(strings(s.props.specialities));
    list = all.filter((x) => pick.has(x.slug));
  }
  if (list.length < 6) return null;
  return <SpecialityTicker items={list} />;
}

function Ticker({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <SectionShell section={s} ctx={ctx} bleed className="!py-4">
      <Suspense fallback={null}>
        <TickerInner s={s} />
      </Suspense>
    </SectionShell>
  );
}

async function SpecialityTiles({ s }: { s: Section }) {
  const all = await loadSpecialities();
  const bySlug = new Map(all.map((x) => [x.slug, x]));
  const count = num(s.props.count, 10);
  const chosen =
    str(s.props.source, "popular") === "custom"
      ? strings(s.props.specialities)
      : POPULAR.map((p) => p.slug);
  let tiles = chosen.flatMap((slug) => {
    const row = bySlug.get(slug);
    return row ? [{ ...row, icon: ICON_BY_SLUG.get(slug) ?? (Stethoscope as IconType) }] : [];
  });
  if (tiles.length < 4) tiles = all.slice(0, count).map((x) => ({ ...x, icon: ICON_BY_SLUG.get(x.slug) ?? (Stethoscope as IconType) }));
  tiles = tiles.slice(0, count);
  const stagger = s.design.animation === "stagger" || s.design.animation === "fade";
  return (
    <FlashlightGrid>
      <ul className={cn("grid grid-cols-2 gap-3 text-left sm:grid-cols-3 lg:grid-cols-5", stagger && "db-stagger")}>
        {tiles.map(({ id, name, slug, icon: Icon }, i) => (
          <li key={id} className="db-flash" style={{ ["--i" as string]: i }}>
            <Link
              href={`/specialities/${encodeURIComponent(slug)}`}
              className="db-press group flex h-full min-h-[5rem] items-center gap-2.5 cms-rounded bg-white p-3 text-[var(--cms-ink)] ring-1 ring-[var(--cms-accent)]/10 transition-colors hover:bg-[var(--cms-accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cms-accent)]"
            >
              {SPOT_FOR_SPECIALITY[slug] ? (
                <MedicalSpot name={SPOT_FOR_SPECIALITY[slug]!} className="size-10 shrink-0 sm:size-12" />
              ) : (
                <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-full", HUE_TILE[hueFor(slug)])}>
                  <Icon className="size-5" aria-hidden />
                </span>
              )}
              <span className="min-w-0 flex-1 text-sm font-semibold leading-snug [overflow-wrap:anywhere] sm:text-[15px]">{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </FlashlightGrid>
  );
}

function SpecialityGrid({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading
        section={s}
        ctx={ctx}
        fallbackKey="home.popularSpecialities"
        action={
          bool(s.props.showViewAll, true) ? (
            <Link href="/search" className="shrink-0 text-sm font-semibold text-[var(--cms-accent)] underline-offset-4 hover:underline">
              <Translated id="home.viewAll" />
            </Link>
          ) : undefined
        }
      />
      <Suspense
        fallback={
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-hidden>
            {Array.from({ length: 10 }, (_, i) => (
              <li key={i} className="db-shimmer min-h-[6.5rem] rounded-2xl" />
            ))}
          </ul>
        }
      >
        <SpecialityTiles s={s} />
      </Suspense>
    </SectionShell>
  );
}

const STAT_LABELS: Record<HomeStatKey, MessageKey> = {
  doctors: "home.statDoctors",
  clinics: "home.statClinics",
  cities: "home.statCities",
  appointments: "home.statAppointments",
};

async function StatsInner({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  if (str(s.props.mode, "live") === "manual") {
    const typed = items(s.props.items);
    if (!typed.length) return null;
    return (
      <SectionShell section={s} ctx={ctx}>
        <SectionHeading section={s} ctx={ctx} fallbackKey="home.statsTitle" />
        <ManualStats items={typed} />
      </SectionShell>
    );
  }
  const stats = await loadStats();
  if (!stats.length) return null;
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.statsTitle" />
      <AnimatedStats items={stats.map((x) => ({ key: x.key, value: x.value, label: STAT_LABELS[x.key] }))} />
    </SectionShell>
  );
}

function Stats({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <Suspense fallback={null}>
      <StatsInner s={s} ctx={ctx} />
    </Suspense>
  );
}

// ── Trust counters ──────────────────────────────────────────────────────

const TRUST_META: Record<TrustCounterKey, { label: MessageKey; icon: IconType; spot: MedicalSpotName }> = {
  verifiedDoctors: { label: "discover.trustDoctors", icon: BadgeCheck, spot: "stethoscope" },
  completedVisits: { label: "discover.trustVisits", icon: CalendarCheck, spot: "ecgMonitor" },
  cities: { label: "discover.trustCities", icon: MapPin, spot: "firstAid" },
  averageRating: { label: "discover.trustRating", icon: Star, spot: "heart" },
};

/** Rounds down to a tidy figure ("1,200+") so a counter never overstates. */
function tidyCount(value: number): string {
  const step = value >= 1000 ? 100 : value >= 100 ? 10 : 1;
  const n = Math.floor(value / step) * step;
  return `${n.toLocaleString("en-IN")}${n < value ? "+" : ""}`;
}

async function TrustCountersInner({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const counters = await loadTrust();
  if (!counters) return null;
  const shown = visibleTrustCounters(counters, {
    verifiedDoctors: num(s.props.minDoctors, 10),
    completedVisits: num(s.props.minVisits, 100),
    cities: num(s.props.minCities, 3),
    averageRating: num(s.props.minReviews, 25),
  });
  if (!shown.length) return null;
  const medicalIcons = str(s.props.iconStyle, "medical") === "medical";
  return (
    <SectionShell section={s} ctx={ctx}>
      {/* One figure alone would leave half the row empty: it sits beside the heading. */}
      <div className={cn(shown.length === 1 && "sm:grid sm:grid-cols-2 sm:items-center sm:gap-6 [&>dl]:grid-cols-1")}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="discover.trustTitle" subtitleFallbackKey="discover.trustSubtitle" className={shown.length === 1 ? "sm:mb-0" : undefined} />
      <dl
        className={cn(
          "grid gap-3 text-left",
          shown.length >= 4 ? "grid-cols-2 lg:grid-cols-4" : shown.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2",
          s.design.animation !== "none" && "db-stagger",
        )}
      >
        {shown.map((c, i) => {
          const meta = TRUST_META[c.key];
          const Icon = meta.icon;
          return (
            <div
              key={c.key}
              style={{ ["--i" as string]: i }}
              className="flex items-center gap-3 cms-rounded bg-[var(--cms-accent-soft)]/60 px-4 py-3.5 ring-1 ring-[var(--cms-accent)]/10"
            >
              {medicalIcons ? (
                <MedicalSpot name={meta.spot} className={cn("size-12 shrink-0", c.key === "averageRating" && "cms-med-beat")} />
              ) : (
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]">
                  <Icon className="size-5" aria-hidden />
                </span>
              )}
              <div className="flex min-w-0 flex-col-reverse">
                <dt className="truncate text-[13px] text-[var(--cms-muted)]">
                  <Translated id={meta.label} />
                </dt>
                <dd className="font-sans text-2xl font-semibold tracking-[-0.02em] text-[var(--cms-ink)] tabular-nums">
                  {c.key === "averageRating" ? (
                    <>
                      {c.value.toFixed(1)}
                      <span className="text-base font-medium text-[var(--cms-muted)]">/5</span>
                    </>
                  ) : (
                    tidyCount(c.value)
                  )}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>
      </div>
    </SectionShell>
  );
}

function TrustCounters({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <Suspense fallback={null}>
      <TrustCountersInner s={s} ctx={ctx} />
    </Suspense>
  );
}

async function DoctorsInner({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const source = str(s.props.source, "featured");
  const fromPage = source === "context";
  const key = JSON.stringify({
    limit: num(s.props.limit, 12),
    specialitySlug: fromPage ? ctx.vars?.specialitySlug : source === "speciality" ? strings(s.props.speciality)[0] : undefined,
    city: fromPage ? ctx.vars?.city : source === "city" ? strings(s.props.city)[0] : undefined,
    slugs: source === "manual" ? strings(s.props.doctors) : undefined,
  });
  const doctors = await loadDoctors(key);
  if (doctors.length < (fromPage ? 1 : 3)) return null;
  return (
    <SectionShell section={s} ctx={ctx}>
      <div className="-mb-12 max-w-[calc(100%-6.5rem)] text-left">
        <SectionHeading section={{ ...s, design: { ...s.design, align: "left" } }} ctx={ctx} fallbackKey="home.meetDoctors" className="mb-0" />
      </div>
      <div className="text-left">
        <DoctorCarousel doctors={doctors} />
      </div>
    </SectionShell>
  );
}

function Doctors({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <Suspense fallback={null}>
      <DoctorsInner s={s} ctx={ctx} />
    </Suspense>
  );
}

const DEFAULT_CITIES = ["Bengaluru", "Mumbai", "Delhi", "Chennai", "Hyderabad", "Kolkata", "Pune", "Ahmedabad"];

/** City name → its hub page (`/india/state/city`), or the search page when no hub exists yet. */
async function cityLinks(): Promise<Map<string, string>> {
  const hubs = await listDirectoryCities(prisma).catch(() => []);
  return new Map(hubs.map((h) => [h.city.toLowerCase(), `/india/${h.state.slug}/${h.citySlug}`]));
}

async function CitiesList({ s }: { s: Section }) {
  const typed = items(s.props.items).map((i) => str(i.name).trim()).filter(Boolean);
  const cities = typed.length ? typed : DEFAULT_CITIES;
  const hubs = await cityLinks();
  return (
      <ul className={cn("grid grid-cols-2 gap-3 text-left sm:grid-cols-4", s.design.animation === "stagger" && "db-stagger")}>
        {cities.map((city, i) => (
          <li key={city} style={{ ["--i" as string]: i }}>
            <Link
              href={hubs.get(city.toLowerCase()) ?? `/search?city=${encodeURIComponent(city)}`}
              className="group flex min-h-14 items-center gap-3 cms-rounded border border-[var(--cms-accent)]/10 bg-white px-4 py-3 text-[15px] font-medium text-[var(--cms-ink)] transition-colors hover:border-[var(--cms-accent)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cms-accent)]"
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]">
                <MapPin className="size-4" aria-hidden />
              </span>
              {city}
            </Link>
          </li>
        ))}
      </ul>
  );
}

function Cities({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.topCities" />
      <Suspense fallback={<div className="min-h-32" aria-hidden />}>
        <CitiesList s={s} />
      </Suspense>
    </SectionShell>
  );
}

// ── Persuasion ──────────────────────────────────────────────────────────

const DEFAULT_STEPS: Array<{ title: MessageKey; body: MessageKey; art: "find" | "pick" | "confirm" }> = [
  { title: "home.step1Title", body: "home.step1Body", art: "find" },
  { title: "home.step2Title", body: "home.step2Body", art: "pick" },
  { title: "home.step3Title", body: "home.step3Body", art: "confirm" },
];

function Steps({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const typed = items(s.props.items);
  const steps = typed.length
    ? typed.map((it, i) => ({
        key: str(it._id, String(i)),
        art: (["find", "pick", "confirm"].includes(str(it.art)) ? str(it.art) : "find") as "find",
        title: <CmsText value={it.title} />,
        body: <CmsText value={it.body} />,
      }))
    : DEFAULT_STEPS.map((d) => ({ key: d.title, art: d.art, title: <Translated id={d.title} />, body: <Translated id={d.body} /> }));
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.howItWorks" />
      <div className="text-left">
        <StepsProgress
          steps={steps.map((st) => ({
            key: st.key,
            content: (
              <>
                <div className="mb-1 flex h-32 items-center justify-center cms-rounded bg-[var(--cms-accent-soft)]/60 ring-1 ring-[var(--cms-accent)]/10">
                  <StepIllustration kind={st.art} className="h-24 w-auto" />
                </div>
                <h3 className="font-sans text-lg font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">{st.title}</h3>
                <p className="max-w-xs text-[15px] leading-relaxed text-[var(--cms-muted)]">{st.body}</p>
              </>
            ),
          }))}
        />
      </div>
    </SectionShell>
  );
}

const DEFAULT_TRUST: Array<{ icon: IconType; label: MessageKey }> = [
  { icon: BadgeCheck, label: "home.trustVerified" },
  { icon: CalendarClock, label: "home.trustRealtime" },
  { icon: IndianRupee, label: "common.patientsAlwaysFree" },
  { icon: Lock, label: "home.trustPrivate" },
];

const SLIDE_TONES: Record<string, string> = {
  mint: "bg-[#e3f4ef]",
  sky: "bg-[#e6eefb]",
  peach: "bg-[#fdeee9]",
};
const SLIDE_ART = new Set<MedicalArtName>([
  "doctor", "clinic", "calendar", "video", "lab", "pills", "library", "chat", "find", "map", "shield", "app",
]);

function SliderSection({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const list = items(s.props.slides).filter((it) => hasText(it.title) || image(it.image));
  if (!list.length) return null;
  const layout = str(s.props.layout, "single") === "cards" ? "cards" : "single";
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} />
      <CmsSlider layout={layout} autoplay={bool(s.props.autoplay, true)} interval={num(s.props.interval, 6)}>
        {list.map((it, i) => {
          const img = image(it.image);
          const artName = str(it.art, "doctor") as MedicalArtName;
          const art = SLIDE_ART.has(artName) ? artName : "doctor";
          const tone = SLIDE_TONES[str(it.tone, "mint")] ?? SLIDE_TONES.mint;
          const motionName = str(it.motion, "none") as MotionName;
          const motion = (MOTION_NAMES as readonly string[]).includes(motionName) ? motionName : null;
          const picture = img ? (
            <CmsImg img={img} sizes="(min-width: 1024px) 480px, 90vw" className={cn("aspect-[4/3] w-full object-cover", layout === "single" ? "md:aspect-[5/4] md:h-full" : "cms-rounded")} />
          ) : motion ? (
            <MedicalMotion name={motion} />
          ) : (
            <MedicalArt name={art} />
          );
          const text = (
            <div className={cn("flex flex-col items-start gap-2 text-left", layout === "cards" && "flex-1")}>
              {hasText(it.eyebrow) ? (
                <p className="text-sm font-medium text-[var(--cms-accent)]">
                  <CmsText value={it.eyebrow} />
                </p>
              ) : null}
              <h3
                className={cn(
                  "font-semibold tracking-[-0.01em] text-balance text-[var(--cms-ink)]",
                  layout === "single" ? "text-2xl sm:text-[2rem] sm:leading-tight" : "text-lg",
                )}
              >
                <CmsText value={it.title} brand={ctx.brand} />
              </h3>
              {hasText(it.body) ? (
                <p className={cn("text-pretty text-[var(--cms-muted)]", layout === "single" ? "max-w-md text-base" : "text-[15px]")}>
                  <CmsText value={it.body} brand={ctx.brand} />
                </p>
              ) : null}
              {link(it.cta) ? (
                <div className={layout === "single" ? "mt-3" : "mt-auto pt-2"}>
                  <CmsButton value={it.cta} variant={layout === "single" ? "primary" : "ghost"} ctx={ctx} />
                </div>
              ) : null}
            </div>
          );
          return layout === "single" ? (
            <div
              key={str(it._id, String(i))}
              className={cn(
                "grid items-center gap-6 cms-rounded",
                img ? "overflow-hidden md:grid-cols-2 md:gap-0" : "px-6 py-8 sm:px-10 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:py-10",
                tone,
              )}
            >
              {img ? <div className="px-6 pb-8 sm:px-10 md:py-10">{text}</div> : text}
              <div className={cn("order-first mx-auto w-full md:order-none", img ? "h-full" : "max-w-[16rem] md:max-w-none")}>{picture}</div>
            </div>
          ) : (
            <div key={str(it._id, String(i))} className="flex h-full flex-col gap-4 cms-rounded bg-white p-5 ring-1 ring-black/5">
              <div className={cn("cms-rounded px-6 py-3", img ? "p-0" : tone)}>{picture}</div>
              {text}
            </div>
          );
        })}
      </CmsSlider>
    </SectionShell>
  );
}

function MotionCardsSection({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const list = items(s.props.items).filter((it) => hasText(it.title)).slice(0, 6);
  if (!list.length) return null;
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.motionTitle" subtitleFallbackKey="home.motionSupport" />
      <ul
        className={cn(
          "grid gap-4 text-left sm:grid-cols-2",
          list.length >= 4 ? "lg:grid-cols-4" : list.length === 3 ? "lg:grid-cols-3" : "",
          s.design.animation !== "none" && "db-stagger",
        )}
      >
        {list.map((it, i) => {
          const name = str(it.motion, "heartbeat") as MotionName;
          const cta = link(it.cta);
          const inner = (
            <>
              <div className="cms-rounded bg-[var(--cms-accent-soft)]/60 px-4 py-2">
                <MedicalMotion name={(MOTION_NAMES as readonly string[]).includes(name) ? name : "heartbeat"} />
              </div>
              <h3 className="mt-4 text-[17px] font-semibold leading-snug text-[var(--cms-ink)]">
                <CmsText value={it.title} brand={ctx.brand} />
              </h3>
              {hasText(it.body) ? (
                <p className="mt-1.5 text-[15px] text-pretty text-[var(--cms-muted)]">
                  <CmsText value={it.body} brand={ctx.brand} />
                </p>
              ) : null}
              {cta && hasText(cta.label) ? (
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-medium text-[var(--cms-accent)]">
                  <CmsText value={cta.label} />
                  <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
                </span>
              ) : null}
            </>
          );
          const cls = "group flex h-full flex-col cms-rounded bg-white p-4 ring-1 ring-black/5";
          return (
            <li key={str(it._id, String(i))} style={{ ["--i" as string]: i }}>
              {cta ? (
                <Link
                  href={cta.href}
                  className={cn(cls, "transition-shadow hover:shadow-[0_14px_30px_-20px_rgb(15_42_40/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cms-accent)]")}
                >
                  {inner}
                </Link>
              ) : (
                <div className={cls}>{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </SectionShell>
  );
}

function MedicalBandSection({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const rows = str(s.props.rows, "both");
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.bandTitle" subtitleFallbackKey="home.bandSupport" />
      <MedicalBand rows={rows === "equipment" || rows === "body" ? rows : "both"} />
    </SectionShell>
  );
}

function CareJourneySection({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.journeyTitle" subtitleFallbackKey="home.journeySupport" />
      <CareJourney brand={ctx.brand} showLink={bool(s.props.showLink, true)} />
    </SectionShell>
  );
}

function Trust({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const typed = items(s.props.items);
  const list: Array<{ key: string; icon: ReactNode; text: ReactNode }> = typed.length
    ? typed.map((it, i) => ({ key: str(it._id, String(i)), icon: <CmsIcon name={it.icon} className="size-5" />, text: <CmsText value={it.text} /> }))
    : DEFAULT_TRUST.map(({ icon: Icon, label }) => ({ key: label, icon: <Icon className="size-5" aria-hidden />, text: <Translated id={label} /> }));
  return (
    <SectionShell section={s} ctx={ctx}>
      <ul className={cn("grid gap-x-6 gap-y-5 text-left sm:grid-cols-2 lg:grid-cols-4", s.design.animation === "stagger" && "db-stagger")}>
        {list.map((it, i) => (
          <li key={it.key} className="flex items-start gap-3" style={{ ["--i" as string]: i }}>
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]">{it.icon}</span>
            <span className="pt-1.5 text-[15px] leading-snug text-[var(--cms-ink)]">{it.text}</span>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

const COLS: Record<string, string> = { "2": "sm:grid-cols-2", "3": "sm:grid-cols-2 lg:grid-cols-3", "4": "sm:grid-cols-2 lg:grid-cols-4" };

function Features({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const list = items(s.props.items);
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} />
      <ul className={cn("grid gap-4 text-left", COLS[str(s.props.columns, "3")] ?? COLS["3"], s.design.animation !== "none" && "db-stagger")}>
        {list.map((it, i) => (
          <li
            key={str(it._id, String(i))}
            style={{ ["--i" as string]: i }}
            className="group flex items-start gap-4 cms-rounded bg-white p-6 ring-1 ring-[var(--cms-accent)]/10 transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-20px_rgb(15_42_40/0.35)] motion-reduce:hover:translate-y-0"
          >
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--cms-accent-soft)] text-[var(--cms-accent)] transition-transform duration-300 group-hover:rotate-[-6deg]">
              <CmsIcon name={it.icon} className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
                <CmsText value={it.title} />
              </h3>
              <p className="text-[15px] leading-relaxed text-[var(--cms-muted)]">
                <CmsText value={it.body} />
              </p>
            </div>
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

const TINT: Record<string, string> = {
  mint: "bg-[#E4F4EF]",
  sky: "bg-[#E6F0FB]",
  warm: "bg-[#FBF2E4]",
  white: "bg-white ring-1 ring-black/5",
};
const SIZE: Record<string, string> = {
  small: "",
  wide: "sm:col-span-2",
  tall: "sm:row-span-2",
};

function Bento({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const list = items(s.props.items);
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} />
      <ul className={cn("grid auto-rows-[minmax(11rem,auto)] gap-4 text-left sm:grid-cols-2 lg:grid-cols-3", s.design.animation !== "none" && "db-stagger")}>
        {list.map((it, i) => {
          const img = image(it.image);
          return (
            <li
              key={str(it._id, String(i))}
              style={{ ["--i" as string]: i }}
              className={cn(
                "group relative flex flex-col justify-between gap-4 overflow-hidden cms-rounded p-6",
                TINT[str(it.tint, "mint")] ?? TINT.mint,
                SIZE[str(it.size, "small")],
              )}
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[var(--cms-accent)]">
                  <CmsIcon name={it.icon} className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <h3 className="text-lg font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
                    <CmsText value={it.title} />
                  </h3>
                  <p className="max-w-md text-[15px] leading-relaxed text-[var(--cms-muted)]">
                    <CmsText value={it.body} />
                  </p>
                </div>
              </div>
              {img ? (
                <CmsImg img={img} sizes="(min-width: 1024px) 400px, 100vw" className="mt-2 max-h-56 w-full rounded-xl object-cover" />
              ) : null}
            </li>
          );
        })}
      </ul>
    </SectionShell>
  );
}

function Cell({ value }: { value: unknown }) {
  const raw = value && typeof value === "object" ? str((value as Record<string, unknown>).en).trim().toLowerCase() : "";
  if (["yes", "y", "✓", "true"].includes(raw))
    return (
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]">
        <Check className="size-4" aria-label="Yes" />
      </span>
    );
  if (["no", "n", "✗", "false"].includes(raw))
    return (
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-black/5 text-black/40">
        <X className="size-4" aria-label="No" />
      </span>
    );
  if (raw === "-" || raw === "")
    return <Minus className="mx-auto size-4 text-black/25" aria-label="—" />;
  return <CmsText value={value} />;
}

function Comparison({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const rows = items(s.props.rows);
  const cols = (["a", "b", "c"] as const).filter((c) => c !== "c" || hasText(s.props.colC));
  const hi = str(s.props.highlight, "a");
  const head: Record<string, unknown> = { a: s.props.colA, b: s.props.colB, c: s.props.colC };
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} />
      <div className="overflow-x-auto cms-rounded bg-white ring-1 ring-black/5">
        <table className="w-full min-w-[32rem] border-collapse text-left text-[15px]">
          <thead>
            <tr>
              <th className="p-4" />
              {cols.map((c) => (
                <th
                  key={c}
                  scope="col"
                  className={cn("p-4 text-center font-semibold", hi === c ? "bg-[var(--cms-accent)] text-white" : "text-[var(--cms-ink)]")}
                >
                  <CmsText value={head[c]} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={str(r._id, String(i))} className="border-t border-black/5">
                <th scope="row" className="p-4 font-medium text-[var(--cms-ink)]">
                  <CmsText value={r.label} />
                </th>
                {cols.map((c) => (
                  <td key={c} className={cn("p-4 text-center", hi === c && "bg-[var(--cms-accent-soft)]/50")}>
                    <Cell value={r[c]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionShell>
  );
}

// ── Content ─────────────────────────────────────────────────────────────

function RichText({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  if (!hasText(s.props.html)) return null;
  return (
    <SectionShell section={s} ctx={ctx}>
      <CmsHtml value={s.props.html} className={cn("cms-prose", s.design.align === "center" ? "mx-auto" : "text-left")} />
    </SectionShell>
  );
}

function ImageText({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const img = image(s.props.image);
  const left = str(s.props.imageSide, "right") === "left";
  const bullets = items(s.props.bullets);
  return (
    <SectionShell section={s} ctx={ctx}>
      <div className="grid items-center gap-10 text-left lg:grid-cols-2">
        <div className={cn("flex flex-col gap-4", left && "lg:order-2")}>
          <SectionHeading section={{ ...s, design: { ...s.design, align: "left" } }} ctx={ctx} className="mb-0" />
          <CmsHtml value={s.props.body} className="cms-prose" />
          {bullets.length ? (
            <ul className="flex flex-col gap-2.5">
              {bullets.map((b, i) => (
                <li key={str(b._id, String(i))} className="flex items-start gap-3 text-[15px] text-[var(--cms-ink)]">
                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  <CmsText value={b.text} />
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-2">
            <CmsButton value={s.props.cta} variant="primary" ctx={ctx} />
          </div>
        </div>
        <div className={cn("relative", s.design.animation === "parallax" && "cms-parallax-art")}>
          <div aria-hidden className={cn("absolute -inset-3 -z-10 rounded-[2rem] bg-[var(--cms-accent-soft)]", left ? "-rotate-2" : "rotate-2")} />
          {img ? (
            <CmsImg img={img} sizes="(min-width: 1024px) 560px, 100vw" className="aspect-[4/3] w-full cms-rounded object-cover shadow-lg" />
          ) : (
            <HeroBookingPreview />
          )}
        </div>
      </div>
    </SectionShell>
  );
}

function Faq({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const list = items(s.props.items).filter((it) => hasText(it.q));
  if (!list.length) return null;
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} />
      <div className="cms-faq flex flex-col gap-3 text-left">
        {list.map((it, i) => (
          <details key={str(it._id, String(i))} className="group cms-rounded bg-white ring-1 ring-black/5 open:ring-[var(--cms-accent)]/25">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-[16px] font-semibold text-[var(--cms-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cms-accent)]">
              <CmsText value={it.q} />
              <span className="cms-faq-icon inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-[var(--cms-accent)] transition-transform duration-300">
                <span aria-hidden className="text-xl leading-none">+</span>
              </span>
            </summary>
            <div className="px-5 pb-5 text-[15px] leading-relaxed whitespace-pre-line text-[var(--cms-muted)]">
              <CmsText value={it.a} />
            </div>
          </details>
        ))}
      </div>
    </SectionShell>
  );
}

function videoSource(url: string): VideoSource | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/)?.[1] ?? null;
    }
    if (id && /^[\w-]{6,20}$/.test(id)) {
      return { kind: "youtube", embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` };
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const vid = u.pathname.match(/(\d{6,12})/)?.[1];
      if (vid) return { kind: "vimeo", embed: `https://player.vimeo.com/video/${vid}?autoplay=1&dnt=1` };
    }
    if (u.protocol === "https:" && /\.(mp4|webm)$/i.test(u.pathname)) return { kind: "file", src: u.toString() };
  } catch {
    if (url.startsWith("/") && /\.(mp4|webm)$/i.test(url)) return { kind: "file", src: url };
  }
  return null;
}

function Video({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const source = videoSource(str(s.props.url));
  if (!source) return null;
  const poster = image(s.props.poster);
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} />
      <figure className="mx-auto max-w-4xl">
        <VideoPlayer source={source} poster={poster?.url ?? null} posterAlt={poster?.alt ?? ""} />
        {hasText(s.props.caption) ? (
          <figcaption className="mt-3 text-center text-sm text-[var(--cms-muted)]">
            <CmsText value={s.props.caption} />
          </figcaption>
        ) : null}
      </figure>
    </SectionShell>
  );
}

function Gallery({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const list = items(s.props.images).filter((it) => image(it.image));
  if (!list.length) return null;
  const carousel = str(s.props.layout, "grid") === "carousel";
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} />
      <ul
        className={cn(
          carousel
            ? "-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6"
            : "grid grid-cols-2 gap-3 sm:grid-cols-3",
          !carousel && s.design.animation !== "none" && "db-stagger",
        )}
      >
        {list.map((it, i) => {
          const img = image(it.image)!;
          return (
            <li key={str(it._id, String(i))} style={{ ["--i" as string]: i }} className={cn(carousel && "w-[78%] shrink-0 snap-start sm:w-[42%] lg:w-[30%]")}>
              <figure className="group overflow-hidden cms-rounded bg-white ring-1 ring-black/5">
                <div className="overflow-hidden">
                  <CmsImg img={img} sizes="(min-width: 1024px) 380px, 50vw" className="aspect-[4/3] w-full object-cover" />
                </div>
                {hasText(it.caption) ? (
                  <figcaption className="p-3 text-left text-sm text-[var(--cms-muted)]">
                    <CmsText value={it.caption} />
                  </figcaption>
                ) : null}
              </figure>
            </li>
          );
        })}
      </ul>
    </SectionShell>
  );
}

function Divider({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const style = str(s.props.style, "line");
  return (
    <SectionShell section={s} ctx={ctx}>
      {style === "line" ? <hr className="border-t border-[var(--cms-accent)]/15" /> : null}
      {style === "wave" ? (
        <svg aria-hidden viewBox="0 0 1200 40" preserveAspectRatio="none" className="h-8 w-full">
          <path d="M0 20 C150 0 300 40 450 20 S750 0 900 20 S1100 40 1200 20" fill="none" stroke="var(--cms-accent)" strokeOpacity="0.25" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
      {style === "pulse" ? <CtaPulseLine className="h-12 w-full" /> : null}
    </SectionShell>
  );
}

// ── Action ──────────────────────────────────────────────────────────────

function Cta({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const p = s.props;
  const primary = (
    <CmsButton value={p.primary} fallbackKey="home.ctaFindDoctor" fallbackHref="/search" variant="primary" ctx={ctx} />
  );
  const dark = s.design.background === "dark";
  const patientsOnly = str(p.audience, "both") === "patients";
  return (
    <SectionShell section={s} ctx={ctx} bleed className="px-4 sm:px-6">
      <div
        className={cn(
          "relative isolate mx-auto w-full max-w-6xl overflow-hidden rounded-[calc(var(--cms-radius)*1.6)] px-6 py-14 text-center sm:px-12 sm:py-16",
          dark ? "bg-white/5 ring-1 ring-white/10" : "bg-[var(--cms-accent-soft)]",
        )}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="cms-care-pattern absolute inset-0 opacity-70" />
          {bool(p.pulseLine, true) ? <CtaPulseLine className="absolute inset-x-0 bottom-5 h-16 w-full sm:bottom-8" /> : null}
        </div>
        <h2 className="mx-auto max-w-xl font-sans text-[28px] font-semibold leading-tight tracking-[-0.025em] text-balance text-[var(--cms-ink)] sm:text-4xl">
          <CmsText value={p.title} fallbackKey="home.ctaTitle" brand={ctx.brand} emphasis strongClassName="text-[var(--cms-accent)] font-semibold" />
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-base text-pretty text-[var(--cms-muted)]">
          <CmsText value={p.body} fallbackKey={patientsOnly ? "home.ctaBodyPatients" : "home.ctaBody"} brand={ctx.brand} />
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {bool(p.magnetic, true) ? <Magnetic className="w-full sm:w-auto">{primary}</Magnetic> : primary}
          <CmsButton
            value={p.secondary}
            fallbackKey={patientsOnly ? "home.ctaVideo" : "home.ctaRegisterClinic"}
            fallbackHref={patientsOnly ? "/search?video=1" : "/for-clinics"}
            variant="ghost"
            ctx={ctx}
          />
        </div>
      </div>
    </SectionShell>
  );
}

async function AppDownloadInner({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  // Request-time settings (the SMS form depends on a DLT template id).
  await connection();
  const [b, sms] = await Promise.all([
    loadPlatformBranding(),
    getAppLinkSmsConfig(prisma).catch(() => ({ enabled: false, templateId: null })),
  ]);
  const anyApp = Boolean(b.playStoreUrl || b.appStoreUrl || b.androidApkUrl);
  if (!anyApp && !ctx.preview) return null;
  const img = image(s.props.image);
  return (
    <SectionShell section={s} ctx={ctx}>
      <div className="grid items-center gap-10 overflow-hidden cms-rounded bg-[var(--cms-accent-soft)] p-8 text-left sm:p-12 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-4">
          <h2 className="font-sans text-2xl font-semibold tracking-[-0.02em] text-[var(--cms-ink)] sm:text-[32px]">
            <CmsText value={s.props.title} fallbackKey="home.getTheApp" brand={ctx.brand} emphasis strongClassName="text-[var(--cms-accent)] font-semibold" />
          </h2>
          {hasText(s.props.subtitle) ? (
            <p className="max-w-lg text-base text-[var(--cms-muted)]">
              <CmsText value={s.props.subtitle} />
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <AppStoreButtons playStoreUrl={b.playStoreUrl} appStoreUrl={b.appStoreUrl} androidApkUrl={b.androidApkUrl} />
            {!anyApp ? (
              <p className="rounded-lg bg-white/70 px-3 py-2 text-sm text-[var(--cms-muted)]">Add an app link in Admin → Settings → General to show download buttons here.</p>
            ) : null}
          </div>
          {/* Shown only when a DLT template for the app-link SMS is set. */}
          {sms.enabled ? <AppLinkSmsForm /> : null}
        </div>
        <div className="flex justify-center">
          {img ? (
            <CmsImg img={img} sizes="320px" className="max-h-80 w-auto object-contain drop-shadow-xl" />
          ) : (
            <div aria-hidden className="relative h-72 w-40 rounded-[2rem] bg-white p-2 shadow-xl ring-1 ring-black/10">
              <div className="flex h-full flex-col gap-2 rounded-[1.6rem] bg-[var(--cms-accent-soft)] p-3">
                <span className="mx-auto h-1.5 w-10 rounded-full bg-black/10" />
                <span className="h-16 rounded-xl bg-white" />
                <span className="h-8 rounded-xl bg-white/80" />
                <span className="h-8 rounded-xl bg-white/80" />
                <span className="mt-auto h-9 rounded-full bg-[var(--cms-accent)]" />
              </div>
            </div>
          )}
        </div>
      </div>
    </SectionShell>
  );
}

function AppDownload({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <Suspense fallback={null}>
      <AppDownloadInner s={s} ctx={ctx} />
    </Suspense>
  );
}

export const SECTION_RENDERERS: Record<string, (props: { s: Section; ctx: RenderCtx }) => ReactNode> = {
  hero: Hero,
  announcement: Announcement,
  specialityTicker: Ticker,
  specialityGrid: SpecialityGrid,
  stats: Stats,
  trustCounters: TrustCounters,
  consultTiles: ConsultTiles,
  doctorCarousel: Doctors,
  cities: Cities,
  steps: Steps,
  trust: Trust,
  features: Features,
  bento: Bento,
  comparison: Comparison,
  richText: RichText,
  imageText: ImageText,
  faq: Faq,
  video: Video,
  gallery: Gallery,
  divider: Divider,
  cta: Cta,
  appDownload: AppDownload,
  testimonials: Testimonials,
  pricing: Pricing,
  leadForm: LeadFormSection,
  logoWall: LogoWall,
  careNeeds: CareNeeds,
  careJourney: CareJourneySection,
  slider: SliderSection,
  medicalBand: MedicalBandSection,
  motionCards: MotionCardsSection,
  providerBand: ProviderBand,
};

export { videoSource };
