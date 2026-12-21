import { Suspense, cache } from "react";
import { MedicalSpot, spotForConcern } from "@/components/illustrations/medical-spots";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { prisma } from "@docbook/database";
import { listInstantConsultOptions } from "@docbook/business-logic";
import type { Section } from "@docbook/business-logic/page-builder";
import { Translated } from "@/components/i18n/translated";
import { cn } from "@/lib/utils";
import { CmsIcon } from "./cms-icons";
import { SectionHeading, SectionShell, type RenderCtx } from "./section-shell";

const loadOptions = cache(async () => {
  await connection();
  try {
    return await listInstantConsultOptions(prisma);
  } catch {
    return null;
  }
});

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

async function ConsultTilesInner({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  const data = await loadOptions();
  if (!data?.enabled) return null;
  const limit = Math.min(16, Math.max(3, Number(s.props.limit) || 8));
  const concerns = data.options.filter((o) => o.kind === "concern");
  const tiles = (concerns.length >= 3 ? concerns : data.options).slice(0, limit);
  if (tiles.length < 3) return null;
  return (
    <SectionShell section={s} ctx={ctx}>
      <SectionHeading section={s} ctx={ctx} fallbackKey="consult.tilesTitle" subtitleFallbackKey="consult.tilesSubtitle" />
      <ul className={cn("grid grid-cols-2 gap-2.5 text-left sm:grid-cols-3 lg:grid-cols-4", s.design.animation !== "none" && "db-stagger")}>
        {tiles.map((o, i) => (
          <li key={`${o.kind}:${o.slug}`} style={{ ["--i" as string]: i }}>
            <Link
              href={`/consult?topic=${encodeURIComponent(`${o.kind}:${o.slug}`)}`}
              className="group flex h-full gap-3 cms-rounded bg-white p-3.5 ring-1 ring-black/[.06] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-20px_rgb(15_42_40/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0"
            >
              {spotForConcern(o.name, o.icon) ? (
                <MedicalSpot name={spotForConcern(o.name, o.icon)!} className="size-10 shrink-0 self-start" />
              ) : (
                <span className="inline-flex size-10 shrink-0 self-start items-center justify-center rounded-xl bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]">
                  <CmsIcon name={o.icon} className="size-4.5" />
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                <span className="text-[15px] font-semibold leading-snug text-[var(--cms-ink)]">{o.name}</span>
                <span className="rounded-full bg-[var(--cms-accent-soft)]/70 px-2 py-0.5 text-xs font-semibold text-[var(--cms-ink)] tabular-nums">
                  {o.feePaise > 0 ? rupees(o.feePaise) : "Free"}
                </span>
                <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-[var(--cms-accent)]">
                  <Translated id="consult.consultNow" />
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-[var(--cms-muted)]">
        {data.doctorsOnline > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
            <Translated id="consult.doctorsOnline" params={{ n: data.doctorsOnline }} />
          </span>
        ) : null}
        <Link href="/consult" className="font-medium text-[var(--cms-accent)] underline-offset-4 hover:underline">
          <Translated id="consult.pickSpeciality" />
        </Link>
      </p>
    </SectionShell>
  );
}

/** Instant consult concern tiles with live prices. Hidden when the feature is off. */
export function ConsultTiles({ s, ctx }: { s: Section; ctx: RenderCtx }) {
  return (
    <Suspense fallback={null}>
      <ConsultTilesInner s={s} ctx={ctx} />
    </Suspense>
  );
}
