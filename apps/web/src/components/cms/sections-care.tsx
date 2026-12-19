import { Suspense, cache, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Check, Hospital, Stethoscope, Video } from "lucide-react";
import { prisma } from "@docbook/database";
import { listSpecialities } from "@docbook/business-logic";
import type { CmsLinkValue, Section } from "@docbook/business-logic/page-builder";
import type { MessageKey } from "@docbook/i18n";
import { cn } from "@/lib/utils";
import { Translated } from "@/components/i18n/translated";
import { CmsIcon } from "./cms-icons";
import { CmsLines, CmsText } from "./cms-text";
import { SectionHeading, SectionShell, hasText, type RenderCtx } from "./section-shell";

type Item = Record<string, unknown>;
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const items = (v: unknown): Item[] => (Array.isArray(v) ? (v as Item[]) : []);
function link(v: unknown): CmsLinkValue | null {
  const l = v as CmsLinkValue | null;
  return l && typeof l === "object" && typeof l.href === "string" && l.href ? l : null;
}

const specialityNames = cache(async () => {
  await connection();
  try {
    const rows = await listSpecialities(prisma);
    return new Map(rows.map((r) => [r.slug, r.name]));
  } catch {
    return new Map<string, string>();
  }
});

// Soft, friendly tints that rotate across the tiles.
const TINTS = [
  "bg-[#E4F4EF] text-[#0f5d55]",
  "bg-[#E6F0FB] text-[#1d4f86]",
  "bg-[#FBF2E4] text-[#8a5a12]",
  "bg-[#EFEAFB] text-[#5b3f9a]",
];

// ── Care needs ──────────────────────────────────────────────────────────

async function NeedTiles({ s }: { s: Section }) {
  const names = await specialityNames();
  const list = items(s.props.items).filter((it) => hasText(it.title));
  const animate = s.design.animation !== "none";
  return (
    <ul className={cn("grid grid-cols-2 gap-3 text-left sm:gap-4 lg:grid-cols-4", animate && "db-stagger")}>
      {list.map((it, i) => {
        const slug = str(it.speciality);
        const href = slug ? `/search?speciality=${encodeURIComponent(slug)}` : "/search";
        const name = slug ? names.get(slug) : null;
        return (
          <li key={str(it._id, String(i))} style={{ ["--i" as string]: i }}>
            <Link
              href={href}
              className="db-press group flex h-full min-h-[8.5rem] flex-col justify-between gap-4 cms-rounded bg-white p-4 ring-1 ring-black/[.06] transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-22px_rgb(15_42_40/0.4)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cms-accent)] motion-reduce:hover:translate-y-0 sm:p-5"
            >
              <span
                className={cn(
                  "inline-flex size-11 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105 motion-reduce:group-hover:transform-none",
                  TINTS[i % TINTS.length],
                )}
              >
                <CmsIcon name={it.icon} className="size-5" />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-[15px] font-semibold leading-snug text-[var(--cms-ink)] sm:text-base">
                  <CmsText value={it.title} />
                </span>
                {name ? (
                  <span className="flex items-center gap-1 text-[13px] text-[var(--cms-muted)]">
                    {name}
                    <ArrowRight
                      aria-hidden
                      className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100 motion-reduce:transition-none"
                    />
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function VideoCard() {
  return (
    <div className="relative mt-4 flex flex-col items-start gap-5 overflow-hidden cms-rounded bg-[linear-gradient(120deg,#dff3ee,#e6f0fb_70%)] p-6 text-left sm:flex-row sm:items-center sm:p-7">
      <span className="relative inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-white text-[var(--cms-accent)] shadow-sm">
        <span
          aria-hidden
          className="absolute inset-0 rounded-full ring-2 ring-[var(--cms-accent)]/30 motion-safe:animate-[ping_2.6s_cubic-bezier(0,0,0.2,1)_infinite]"
        />
        <Video aria-hidden className="size-6" />
      </span>
      <div className="flex flex-1 flex-col gap-1">
        <p className="text-lg font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
          <Translated id="home.needsVideoTitle" />
        </p>
        <p className="text-[15px] text-[var(--cms-muted)]">
          <Translated id="home.needsVideoBody" />
        </p>
      </div>
      <Link href="/search?video=1" className="cms-btn cms-btn-primary w-full sm:w-auto">
        <Translated id="home.needsVideoCta" />
      </Link>
    </div>
  );
}

export function CareNeeds({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const showVideo = s.props.showVideo !== false;
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="home.needsTitle" subtitleFallbackKey="home.needsSupport" />
      <Suspense
        fallback={
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} className="db-shimmer min-h-[8.5rem] rounded-2xl" />
            ))}
          </ul>
        }
      >
        <NeedTiles s={s} />
      </Suspense>
      {showVideo ? <VideoCard /> : null}
    </SectionShell>
  );
}

// ── For doctors & clinics ───────────────────────────────────────────────

function ProviderCard({
  s,
  prefix,
  icon,
  tone,
  fallbackHref,
}: {
  s: Section;
  prefix: "doctor" | "clinic";
  icon: ReactNode;
  tone: "mint" | "white";
  fallbackHref: string;
}) {
  const p = s.props;
  const cta = link(p[`${prefix}Cta`]);
  const fallbackLabel: MessageKey = prefix === "doctor" ? "home.doctor" : "home.ctaRegisterClinic";
  return (
    <div className="group relative flex flex-col gap-5 rounded-[calc(var(--cms-radius)*1.2)] bg-white/[.06] p-6 ring-1 ring-white/15 backdrop-blur-sm transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-white/[.09] motion-reduce:hover:translate-y-0 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-[#9ee6d3]/15 text-[#9ee6d3] ring-1 ring-[#9ee6d3]/25">
          {icon}
        </span>
        <h3 className="text-xl font-semibold tracking-[-0.015em] text-white sm:text-2xl">
          <CmsText value={p[`${prefix}Title`]} />
        </h3>
      </div>
      {hasText(p[`${prefix}Body`]) ? (
        <p className="text-[15px] leading-relaxed text-white/75">
          <CmsText value={p[`${prefix}Body`]} />
        </p>
      ) : null}
      <CmsLines
        value={p[`${prefix}Points`]}
        className="flex flex-col gap-2.5"
        itemClassName="flex items-start gap-2.5 text-[15px] text-white/90"
        icon={
          <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[#9ee6d3]/20 text-[#9ee6d3]">
            <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
          </span>
        }
      />
      <Link
        href={cta?.href || fallbackHref}
        className={cn(
          "db-press mt-auto inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-[filter,transform] hover:brightness-105 sm:w-fit",
          tone === "mint" ? "bg-[#9ee6d3] text-[#0b2f2c]" : "bg-white text-[#0f3f3c]",
        )}
      >
        <CmsText value={cta?.label} fallbackKey={fallbackLabel} />
        <ArrowRight aria-hidden className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}

export function ProviderBand({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const p = s.props;
  return (
    <SectionShell section={s} ctx={ctx} bleed className="px-4 sm:px-6">
      <div className="relative isolate mx-auto w-full max-w-6xl overflow-hidden rounded-[calc(var(--cms-radius)*1.6)] bg-[linear-gradient(135deg,#0f3f3c,#12555a_55%,#1b4f73)] px-5 py-12 text-left sm:px-10 sm:py-14 lg:px-14">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="cms-care-pattern absolute inset-0 opacity-[.12] invert" />
          <div className="absolute -right-24 -top-24 size-96 rounded-full bg-[radial-gradient(closest-side,rgb(158_230_211/0.25),transparent)] blur-2xl" />
          <div className="absolute -bottom-32 -left-20 size-96 rounded-full bg-[radial-gradient(closest-side,rgb(147_197_253/0.18),transparent)] blur-2xl" />
        </div>
        <div className="mb-8 flex max-w-2xl flex-col gap-3">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#9ee6d3] ring-1 ring-white/15">
            <CmsText value={p.eyebrow} fallbackKey="home.footerProviders" brand={ctx.brand} />
          </span>
          <h2 className="font-sans text-[26px] font-semibold leading-tight tracking-[-0.025em] text-balance text-white sm:text-4xl">
            <CmsText value={p.title} fallbackKey="home.providersTitle" brand={ctx.brand} emphasis strongClassName="font-semibold text-[#9ee6d3]" />
          </h2>
          {hasText(p.subtitle) ? (
            <p className="text-base text-pretty text-white/75 sm:text-lg">
              <CmsText value={p.subtitle} />
            </p>
          ) : null}
        </div>
        <div className={cn("grid gap-4 md:grid-cols-2 lg:gap-6", s.design.animation !== "none" && "db-stagger")}>
          <ProviderCard s={s} prefix="doctor" tone="mint" fallbackHref="/for-doctors" icon={<Stethoscope aria-hidden className="size-6" />} />
          <ProviderCard s={s} prefix="clinic" tone="white" fallbackHref="/for-clinics" icon={<Hospital aria-hidden className="size-6" />} />
        </div>
      </div>
    </SectionShell>
  );
}
