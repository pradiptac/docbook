import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Pill, ShieldAlert, ShieldCheck } from "lucide-react";
import { prisma } from "@docbook/database";
import { openMedicineShareLink } from "@docbook/business-logic";
import { HUE_TILE, hueAt } from "@/lib/hues";
import { PrintButton } from "@/components/print/print-button";
import { formatDate } from "@/lib/format-ist";

export const metadata: Metadata = {
  title: "Shared medicine list",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
  referrer: "no-referrer",
};

const PRINT_CSS = `@media print {
  #medicine-share { color: #000 !important; }
  #medicine-share li { box-shadow: none !important; background: #fff !important; }
}`;

function Unavailable() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-20 text-center">
      <span
        className={`grid size-11 place-items-center rounded-xl ${HUE_TILE.sky}`}
      >
        <ShieldCheck className="size-5" aria-hidden />
      </span>
      <h1 className="font-heading text-xl font-semibold">
        This link isn&apos;t available
      </h1>
      <p className="text-sm text-muted-foreground">
        It may have expired or been turned off by the person who shared it. Ask
        them to send a new link.
      </p>
    </div>
  );
}

/** Plan E3: current medicines and allergies, for a pharmacist, a new doctor or a relative. */
async function List({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const data = await openMedicineShareLink(prisma, token).catch(() => null);
  if (!data) return <Unavailable />;
  const until = formatDate(data.expiresAt);
  return (
    <div
      id="medicine-share"
      className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-8"
    >
      <style>{PRINT_CSS}</style>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-xs font-medium text-hue-teal">
            Shared by {data.sharedBy} until {until}
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {data.person.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {data.person.age != null ? `${data.person.age} years · ` : ""}
            Medicine list as of {formatDate(data.asOf)}
            {data.label ? ` · ${data.label}` : ""}
          </p>
        </div>
        <PrintButton className="uv-btn-secondary h-9 text-sm" />
      </header>

      <section
        className={`flex items-start gap-3 rounded-2xl p-4 ${data.allergies.length ? "bg-hue-rose-soft" : "bg-hue-mint-soft"}`}
        aria-labelledby="allergy-h"
      >
        <span
          className={`grid size-9 shrink-0 place-items-center rounded-xl bg-background/70 ${data.allergies.length ? "text-hue-rose" : "text-hue-mint"}`}
        >
          <ShieldAlert className="size-4" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="allergy-h" className="text-sm font-semibold">
            Allergies
          </h2>
          {data.allergies.length ? (
            <p className="text-sm font-medium text-hue-rose">
              {data.allergies.join(", ")}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              None recorded. Ask the patient to be sure.
            </p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="meds-h">
        <h2 id="meds-h" className="text-sm font-semibold">
          Current medicines ({data.medicines.length})
        </h2>
        {data.medicines.length ? (
          <ul className="flex flex-col gap-1.5">
            {data.medicines.map((m, i) => (
              <li
                key={m.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5"
              >
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-lg ${HUE_TILE[hueAt(i + 2)]}`}
                >
                  <Pill className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    {m.medicineName}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {[
                      m.dosage,
                      m.timesPerDay ? `${m.timesPerDay} a day` : null,
                      m.instructions,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "No details"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No current medicines recorded.
          </p>
        )}
      </section>

      <footer className="border-t border-border pt-3 text-xs text-muted-foreground">
        Shared from Docbook. This link expires on {until}. The list comes from
        the patient&apos;s medicine reminders and prescriptions; check anything
        important with the patient or their doctor.
      </footer>
    </div>
  );
}

export default function SharedMedicinesPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <main className="flex-1 bg-background">
      <Suspense
        fallback={
          <div className="mx-auto h-60 max-w-2xl animate-pulse rounded-2xl bg-muted" />
        }
      >
        <List params={params} />
      </Suspense>
    </main>
  );
}
