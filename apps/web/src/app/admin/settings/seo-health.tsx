import Link from "next/link";
import { CircleAlert, CircleCheck, ExternalLink } from "lucide-react";
import type { SeoCheck } from "@docbook/business-logic";
import { cn } from "@/lib/utils";
import { IndexNowButton } from "./indexnow-button";

const AREA: Record<SeoCheck["area"], { label: string; tone: string }> = {
  seo: { label: "SEO", tone: "bg-hue-sky-soft text-hue-sky" },
  aeo: { label: "AEO", tone: "bg-hue-lavender-soft text-hue-lavender" },
  geo: { label: "GEO", tone: "bg-hue-peach-soft text-hue-peach" },
};

/** Checklist above the SEO settings: what is set, what is thin, where to fix it. */
export function SeoHealth({ checks }: { checks: SeoCheck[] }) {
  const done = checks.filter((c) => c.ok).length;
  const score = Math.round((done / Math.max(1, checks.length)) * 100);
  const byArea = (["seo", "aeo", "geo"] as const).map((a) => {
    const list = checks.filter((c) => c.area === a);
    return { a, ok: list.filter((c) => c.ok).length, total: list.length };
  });
  const sorted = [...checks].sort((x, y) => Number(x.ok) - Number(y.ok));
  return (
    <section className="uv-panel flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="seo-health-title">
      <div className="flex flex-wrap items-center gap-4">
        <div
          className="grid size-16 shrink-0 place-items-center rounded-full text-lg font-semibold tabular-nums"
          style={{ background: `conic-gradient(var(--hue-mint) ${score * 3.6}deg, var(--muted) 0)` }}
          aria-label={`Score ${score} out of 100`}
        >
          <span className="grid size-12 place-items-center rounded-full bg-card">{score}</span>
        </div>
        <div className="flex min-w-[14rem] flex-1 flex-col gap-1">
          <h2 id="seo-health-title" className="text-base font-semibold">Search and AI readiness</h2>
          <p className="text-sm text-muted-foreground">{done} of {checks.length} checks pass. Fix the open ones first; they are listed at the top.</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {byArea.map(({ a, ok, total }) => (
              <span key={a} className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums", AREA[a].tone)}>
                {AREA[a].label} {ok}/{total}
              </span>
            ))}
          </div>
        </div>
        <div className="flex basis-full flex-wrap gap-2 xl:basis-auto">
          {[
            ["/robots.txt", "robots.txt"],
            ["/sitemap.xml", "sitemap.xml"],
            ["/llms.txt", "llms.txt"],
          ].map(([href, label]) => (
            <a key={href} href={href} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted">
              {label}
              <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden />
            </a>
          ))}
          <IndexNowButton />
        </div>
      </div>
      <ul className="grid gap-2 md:grid-cols-2">
        {sorted.map((c) => (
          <li key={c.id} className={cn("flex gap-3 rounded-xl border p-3", c.ok ? "border-border" : "border-hue-amber/40 bg-hue-amber-soft/40")}>
            {c.ok ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0 text-hue-mint" aria-label="Done" />
            ) : (
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-label="To do" />
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                {c.title}
                <span className={cn("rounded px-1.5 text-[10px] font-semibold", AREA[c.area].tone)}>{AREA[c.area].label}</span>
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">{c.detail}</p>
              {!c.ok && c.href ? (
                <Link href={c.href} className="text-xs font-medium text-brand-ink underline-offset-2 hover:underline">
                  Fix this
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
