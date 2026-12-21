import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CalendarClock, ExternalLink, MapPin } from "lucide-react";
import { prisma } from "@docbook/database";
import { AuthorizationError, getEmbedWidget } from "@docbook/business-logic";
import { getTranslator } from "@/lib/i18n/server-t";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { rupees } from "@/components/offers/money";
import { EmbedResize } from "./embed-resize";
import { formatDateKey } from "@/lib/format-ist";

export const metadata: Metadata = { title: "Book an appointment", robots: { index: false, follow: false } };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

function dayLabel(date: string, locale: string) {
  const weekday = new Date(`${date}T12:00:00+05:30`).toLocaleDateString(locale === "en" ? "en-IN" : `${locale}-IN`, { weekday: "short", timeZone: "Asia/Kolkata" });
  return `${weekday}, ${formatDateKey(date)}`;
}
function timeLabel(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale === "en" ? "en-IN" : `${locale}-IN`, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

async function Widget({ params, searchParams }: Props) {
  await connection();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const kind = one(sp.kind) === "clinic" ? "clinic" : "doctor";
  const [{ t, locale }, branding, data] = await Promise.all([
    getTranslator(),
    loadPlatformBranding(),
    getEmbedWidget(prisma, { kind, slug, ref: one(sp.ref) }).catch((e: unknown) => {
      if (e instanceof AuthorizationError) return null;
      throw e;
    }),
  ]);
  if (!data) notFound();

  return (
    <main className="flex min-h-full flex-col gap-3 bg-background p-3 text-foreground sm:p-4">
      <EmbedResize />
      {data.kind === "clinic" ? (
        <header className="flex flex-col">
          <h1 className="text-base font-semibold">{data.title}</h1>
          {data.city ? <p className="text-xs text-muted-foreground">{data.city}</p> : null}
        </header>
      ) : null}
      {data.doctors.length ? (
        <ul className="flex flex-col gap-3">
          {data.doctors.map((d) => (
            <li key={d.slug} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col">
                  <span className="font-semibold">{d.name}</span>
                  {d.specialities ? <span className="text-xs text-muted-foreground">{d.specialities}</span> : null}
                  {d.place ? (
                    <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="size-3.5" aria-hidden />
                      {d.place}
                    </span>
                  ) : null}
                </div>
                {d.feePaise ? <span className="shrink-0 text-sm font-semibold tabular-nums">{rupees(d.feePaise)}</span> : null}
              </div>
              {d.days.length ? (
                <div className="flex flex-col gap-2">
                  {d.days.map((g) => (
                    <div key={g.date} className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-muted-foreground">{dayLabel(g.date, locale)}</span>
                      <div className="flex flex-wrap gap-1.5">
                        {g.slots.map((s) => (
                          <a
                            key={s.startsAt}
                            href={s.href}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex h-8 items-center rounded-lg border border-brand/40 bg-brand-soft/50 px-2.5 text-sm font-medium tabular-nums text-brand-ink hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            {timeLabel(s.startsAt, locale)}
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <CalendarClock className="size-4" aria-hidden />
                  {t("labs.embedNoSlots")}
                </p>
              )}
              <a href={d.bookHref} target="_blank" rel="noopener" className="uv-btn-primary h-9 w-full text-sm">
                {t("labs.embedMoreTimes")}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("labs.embedNoSlots")}</p>
      )}
      <p className="text-center text-[11px] text-muted-foreground">
        {t("labs.embedFooter", { brand: branding.platformName })}
      </p>
    </main>
  );
}

export default function EmbedBookPage(props: Props) {
  return (
    <Suspense fallback={<div className="db-shimmer m-3 h-48 rounded-2xl" aria-hidden />}>
      <Widget {...props} />
    </Suspense>
  );
}
