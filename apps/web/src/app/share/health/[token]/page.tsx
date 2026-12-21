import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Pill, ShieldCheck } from "lucide-react";
import { prisma } from "@docbook/database";
import { openShareLink } from "@docbook/business-logic";
import { HUE_TILE, hueAt } from "@/lib/hues";
import { PrintButton } from "@/components/print/print-button";
import { TimelineMonths, VitalCards } from "@/components/timeline/timeline-list";

export const metadata: Metadata = {
  title: "Shared health summary",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

/** Prints the summary on white, without the buttons. */
const PRINT_CSS = `@media print {
  #health-share { color: #000 !important; }
  #health-share .uv-panel, #health-share li > div, #health-share li > a { box-shadow: none !important; background: #fff !important; }
}`;

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}

function Unavailable() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-20 text-center">
      <span className={`grid size-11 place-items-center rounded-xl ${HUE_TILE.sky}`}>
        <ShieldCheck className="size-5" aria-hidden />
      </span>
      <h1 className="font-heading text-xl font-semibold">This link isn&apos;t available</h1>
      <p className="text-sm text-muted-foreground">
        It may have expired or been turned off by the person who shared it. Ask them to send a new link.
      </p>
    </div>
  );
}

async function Summary({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const data = await openShareLink(prisma, token).catch(() => null);
  if (!data) return <Unavailable />;
  const until = fmtDate(data.expiresAt);
  return (
    <div id="health-share" className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8">
      <style>{PRINT_CSS}</style>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-xs font-medium text-hue-teal">
            Shared by {data.sharedBy} until {until}
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{data.person.name}</h1>
          <p className="text-sm text-muted-foreground">
            {data.person.age != null ? `${data.person.age} years · ` : ""}Health summary, last 24 months
            {data.label ? ` · ${data.label}` : ""}
          </p>
        </div>
        <PrintButton className="uv-btn-secondary h-9 text-sm" />
      </header>

      {data.latestVitals.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Latest vitals</h2>
          <VitalCards vitals={data.latestVitals} />
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Current medicines</h2>
        {data.medicines.length ? (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {data.medicines.map((m, i) => (
              <li key={m.id} className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2">
                <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${HUE_TILE[hueAt(i + 2)]}`}>
                  <Pill className="size-3.5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{m.medicineName}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[m.dosage, m.timesPerDay ? `${m.timesPerDay} a day` : null, m.instructions].filter(Boolean).join(" · ") || "No details"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No medicines recorded.</p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Timeline</h2>
        {data.items.length ? (
          <TimelineMonths items={data.items} />
        ) : (
          <p className="text-sm text-muted-foreground">Nothing recorded in the last 24 months.</p>
        )}
      </section>

      <footer className="border-t border-border pt-3 text-xs text-muted-foreground">
        Shared from Docbook. This link expires on {until}. Information was entered by the patient and their doctors; check
        anything important with the patient.
      </footer>
    </div>
  );
}

export default function SharedHealthPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <main className="flex-1 bg-background">
      <Suspense fallback={<div className="mx-auto h-60 max-w-3xl animate-pulse rounded-2xl bg-muted" />}>
        <Summary params={params} />
      </Suspense>
    </main>
  );
}
