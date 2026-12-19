import { Suspense, cache } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Check, Quote, Star } from "lucide-react";
import { prisma } from "@docbook/database";
import { getClinicLogos, getPublicPlans, getTestimonialReviews } from "@docbook/business-logic";
import type { CmsImageValue, CmsLinkValue, Section } from "@docbook/business-logic/page-builder";
import { cn } from "@/lib/utils";
import { featureLabel } from "@/lib/feature-labels";
import { Translated } from "@/components/i18n/translated";
import { CmsText } from "./cms-text";
import { LeadForm } from "./lead-form";
import { SnapRow } from "./snap-row";
import { SectionHeading, SectionShell, hasText, type RenderCtx } from "./section-shell";

type Item = Record<string, unknown>;
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const items = (v: unknown): Item[] => (Array.isArray(v) ? (v as Item[]) : []);
function image(v: unknown): CmsImageValue | null {
  const i = v as CmsImageValue | null;
  return i && typeof i === "object" && typeof i.url === "string" && i.url ? i : null;
}
function link(v: unknown): CmsLinkValue | null {
  const l = v as CmsLinkValue | null;
  return l && typeof l === "object" && typeof l.href === "string" && l.href ? l : null;
}

const loadReviews = cache(async () => {
  await connection();
  try {
    return await getTestimonialReviews(prisma, 9);
  } catch {
    return [];
  }
});
const loadPlans = cache(async (audience: "CLINIC" | "DOCTOR") => {
  await connection();
  try {
    return await getPublicPlans(prisma, audience);
  } catch {
    return [];
  }
});
const loadLogos = cache(async () => {
  await connection();
  try {
    return await getClinicLogos(prisma, 18);
  } catch {
    return [];
  }
});

function Stars({ value }: { value: number }) {
  const n = Math.max(1, Math.min(5, Math.round(value)));
  return (
    <span className="flex gap-0.5 text-amber-400" role="img" aria-label={`${n} / 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={cn("size-4", i < n ? "fill-current" : "text-black/10")} aria-hidden />
      ))}
    </span>
  );
}

// ── Testimonials ────────────────────────────────────────────────────────

type Story = { id: string; quote: unknown; name: string; role: unknown; rating: number; photo: CmsImageValue | null; href?: string };

function StoryCard({ st, carousel }: { st: Story; carousel: boolean }) {
  return (
    <figure
      className={cn(
        "relative flex flex-col gap-4 cms-rounded bg-white p-6 text-left shadow-[0_1px_2px_rgba(15,46,44,0.06),0_12px_32px_-16px_rgba(15,46,44,0.18)] ring-1 ring-black/5",
        carousel && "w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.7rem)]",
      )}
    >
      <Quote className="absolute right-5 top-5 size-8 text-[var(--cms-accent)]/15" aria-hidden />
      <Stars value={st.rating} />
      <blockquote className="text-[15px] leading-relaxed text-[var(--cms-ink)]">
        “<CmsText value={st.quote} />”
      </blockquote>
      <figcaption className="mt-auto flex items-center gap-3">
        {st.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={st.photo.url} alt="" className="size-10 rounded-full object-cover" loading="lazy" />
        ) : (
          <span aria-hidden className="inline-flex size-10 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-sm font-semibold text-[var(--cms-accent)]">
            {st.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="flex flex-col">
          <span className="text-sm font-semibold text-[var(--cms-ink)]">{st.name}</span>
          {st.href ? (
            <Link href={st.href} className="text-xs text-[var(--cms-muted)] underline-offset-2 hover:text-[var(--cms-accent)] hover:underline">
              <CmsText value={st.role} />
            </Link>
          ) : (
            <span className="text-xs text-[var(--cms-muted)]">
              <CmsText value={st.role} />
            </span>
          )}
        </span>
      </figcaption>
    </figure>
  );
}

async function TestimonialsInner({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const source = str(s.props.source, "reviews");
  let stories: Story[];
  if (source === "manual") {
    stories = items(s.props.items)
      .filter((it) => hasText(it.quote))
      .map((it, i) => ({
        id: str(it._id, String(i)),
        quote: it.quote,
        name: str(it.name, "Patient").trim() || "Patient",
        role: it.role,
        rating: num(it.rating, 5),
        photo: image(it.photo),
      }));
  } else {
    stories = (await loadReviews()).map((r) => ({
      id: r.id,
      quote: { en: r.quote },
      name: r.name,
      role: { en: `Visited ${r.doctorName}` },
      rating: r.rating,
      photo: null,
      href: `/doctor/${r.doctorSlug}`,
    }));
  }
  if (!stories.length) {
    if (!ctx.preview) return null;
    stories = [
      { id: "a", quote: { en: "Booked a skin specialist in two minutes and got a reminder before the visit. Very easy." }, name: "Priya S.", role: { en: "Patient, Pune" }, rating: 5, photo: null },
      { id: "b", quote: { en: "The clinic called back the same day. I liked seeing the fee before booking." }, name: "Arjun K.", role: { en: "Patient, Bengaluru" }, rating: 5, photo: null },
      { id: "c", quote: { en: "Found a paediatrician near home with an evening slot. Our visit was on time." }, name: "Meera R.", role: { en: "Parent, Chennai" }, rating: 4, photo: null },
    ];
  }
  const carousel = str(s.props.layout, "carousel") === "carousel" && stories.length > 3;
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.testimonialsTitle" />
      {carousel ? (
        <SnapRow labelKey="home.testimonialsTitle" brand={ctx.brand}>
          {stories.map((st) => (
            <StoryCard key={st.id} st={st} carousel />
          ))}
        </SnapRow>
      ) : (
        <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", s.design.animation === "stagger" && "db-stagger")}>
          {stories.map((st, i) => (
            <div key={st.id} style={{ ["--i" as string]: i }} className="flex">
              <StoryCard st={st} carousel={false} />
            </div>
          ))}
        </div>
      )}
    </SectionShell>
  );
}

export function Testimonials({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <Suspense fallback={null}>
      <TestimonialsInner s={s} ctx={ctx} />
    </Suspense>
  );
}

// ── Pricing ─────────────────────────────────────────────────────────────

function rupees(paise: number) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(paise / 100);
}

async function PricingInner({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const audience = str(s.props.audience, "CLINIC") === "DOCTOR" ? "DOCTOR" : "CLINIC";
  const plans = await loadPlans(audience);
  if (!plans.length) {
    if (!ctx.preview) return null;
    return (
      <SectionShell section={s} ctx={ctx}>
        <p className="rounded-xl border border-dashed border-black/15 bg-white/70 p-6 text-center text-sm text-neutral-600">
          No active {audience === "CLINIC" ? "clinic" : "doctor"} plans yet. Add plans in Admin → Subscriptions.
        </p>
      </SectionShell>
    );
  }
  const highlight = str(s.props.highlightCode).trim();
  const featured = highlight && plans.some((p) => p.code === highlight) ? highlight : plans.length > 2 ? plans[1]!.code : "";
  const cta = link(s.props.cta);
  const href = cta?.href || (audience === "CLINIC" ? "/register/clinic" : "/register/doctor");
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.pricingTitle" />
      <div
        className={cn(
          "grid items-stretch gap-5 text-left",
          plans.length === 1 ? "mx-auto max-w-md" : plans.length === 2 ? "mx-auto max-w-3xl sm:grid-cols-2" : plans.length === 3 ? "lg:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4",
          s.design.animation === "stagger" && "db-stagger",
        )}
      >
        {plans.map((p, i) => {
          const hot = p.code === featured;
          const interval = (p.billingInterval ?? "").toLowerCase();
          return (
            <div
              key={p.code}
              style={{ ["--i" as string]: i }}
              className={cn(
                "relative flex flex-col gap-5 cms-rounded p-6 transition-transform duration-300 hover:-translate-y-1",
                hot
                  ? "bg-[var(--cms-ink,#0f2e2c)] bg-[linear-gradient(160deg,#0f3d3a,#123a52)] text-white shadow-xl ring-1 ring-white/10"
                  : "bg-white text-[var(--cms-ink)] shadow-sm ring-1 ring-black/5",
              )}
            >
              {hot ? (
                <span className="absolute -top-3 left-6 rounded-full bg-[#8fe3cf] px-3 py-1 text-xs font-semibold text-[#0f3d3a]">
                  <Translated id="home.mostPopular" />
                </span>
              ) : null}
              <div>
                <h3 className="text-lg font-semibold">{p.name}</h3>
                {p.description ? <p className={cn("mt-1 text-sm", hot ? "text-white/70" : "text-[var(--cms-muted)]")}>{p.description}</p> : null}
              </div>
              <p className="flex items-baseline gap-1">
                {p.pricePaise == null ? null : p.pricePaise > 0 ? (
                  <>
                    <span className="text-4xl font-semibold tracking-tight">₹{rupees(p.pricePaise)}</span>
                    {interval.includes("year") || interval.includes("annual") ? (
                      <span className={cn("text-sm", hot ? "text-white/70" : "text-[var(--cms-muted)]")}><Translated id="home.perYear" /></span>
                    ) : interval ? (
                      <span className={cn("text-sm", hot ? "text-white/70" : "text-[var(--cms-muted)]")}><Translated id="home.perMonth" /></span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-4xl font-semibold tracking-tight"><Translated id="home.planFree" /></span>
                )}
              </p>
              <ul className="flex flex-1 flex-col gap-2.5 text-sm">
                {p.features.slice(0, 8).map((f) => (
                  <li key={f.featureKey} className="flex items-start gap-2.5">
                    <span className={cn("mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full", hot ? "bg-white/15 text-[#8fe3cf]" : "bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]")}>
                      <Check className="size-3.5" aria-hidden />
                    </span>
                    <span>
                      {featureLabel(f.featureKey)}
                      {f.limitValue != null && f.limitValue > 0 ? <span className={hot ? "text-white/70" : "text-[var(--cms-muted)]"}>: {f.limitValue.toLocaleString("en-IN")}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href={href}
                className={cn("cms-btn w-full", hot ? "bg-white text-[#0f3d3a] hover:bg-white/90" : "cms-btn-primary")}
              >
                {cta && hasText(cta.label) ? <CmsText value={cta.label} /> : <Translated id="nav.startFree" />}
              </Link>
            </div>
          );
        })}
      </div>
    </SectionShell>
  );
}

export function Pricing({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <Suspense fallback={null}>
      <PricingInner s={s} ctx={ctx} />
    </Suspense>
  );
}

// ── Lead form ───────────────────────────────────────────────────────────

export function LeadFormSection({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const p = s.props;
  return (
    <SectionShell section={s} ctx={ctx}>
      <div className="mx-auto grid max-w-5xl items-center gap-8 overflow-hidden cms-rounded bg-white p-6 text-left shadow-[0_1px_2px_rgba(15,46,44,0.06),0_24px_48px_-24px_rgba(15,46,44,0.22)] ring-1 ring-black/5 sm:p-10 lg:grid-cols-[1fr_1.3fr]">
        <div className="relative flex flex-col gap-3">
          <div aria-hidden className="cms-care-pattern absolute -inset-6 -z-10 opacity-60" />
          <SectionHeading section={{ ...s, design: { ...s.design, align: "left" } }} ctx={ctx} className="mb-0" />
        </div>
        <LeadForm
          slug={ctx.slug ?? ""}
          sectionId={s.id}
          askEmail={bool(p.askEmail, true)}
          askCity={bool(p.askCity, true)}
          askMessage={bool(p.askMessage, true)}
          submitLabel={p.submitLabel}
          success={p.success}
          defaultCity={ctx.vars?.city}
          preview={ctx.preview || !ctx.slug}
        />
      </div>
    </SectionShell>
  );
}

// ── Logo wall ───────────────────────────────────────────────────────────

async function LogoWallInner({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const manual = str(s.props.source, "clinics") === "manual";
  const logos = manual
    ? items(s.props.logos)
        .map((l) => ({ name: str(l.name), href: link(l.href)?.href ?? str(l.href), url: image(l.image)?.url ?? "" }))
        .filter((l) => l.url)
    : await loadLogos();
  if (logos.length < 3) {
    if (!ctx.preview) return null;
    return (
      <SectionShell section={s} ctx={ctx}>
        <p className="rounded-xl border border-dashed border-black/15 bg-white/70 p-6 text-center text-sm text-neutral-600">
          Needs at least 3 logos. {manual ? "Upload logos in the panel." : "Approved clinics with a logo appear here."}
        </p>
      </SectionShell>
    );
  }
  const marquee = bool(s.props.marquee, false) && logos.length >= 5;
  const tile = (l: (typeof logos)[number], i: number, dup = false) => {
    const img = (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={l.url} alt={dup ? "" : l.name} loading="lazy" className="max-h-12 w-auto max-w-[140px] object-contain opacity-70 grayscale transition duration-300 group-hover:opacity-100 group-hover:grayscale-0" />
    );
    const cls = "group flex h-20 min-w-[160px] items-center justify-center rounded-xl bg-white/70 px-5 ring-1 ring-black/5";
    return l.href ? (
      <Link key={`${i}${dup ? "d" : ""}`} href={l.href} className={cls} tabIndex={dup ? -1 : undefined} aria-hidden={dup || undefined}>
        {img}
      </Link>
    ) : (
      <span key={`${i}${dup ? "d" : ""}`} className={cls} aria-hidden={dup || undefined}>
        {img}
      </span>
    );
  };
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.logoWallTitle" />
      {marquee ? (
        <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
          <div className="cms-marquee flex w-max gap-4">
            {logos.map((l, i) => tile(l, i))}
            {logos.map((l, i) => tile(l, i, true))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-4">{logos.map((l, i) => tile(l, i))}</div>
      )}
    </SectionShell>
  );
}

export function LogoWall({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <Suspense fallback={null}>
      <LogoWallInner s={s} ctx={ctx} />
    </Suspense>
  );
}
