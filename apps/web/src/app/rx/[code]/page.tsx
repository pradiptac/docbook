import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import {
  BadgeCheck,
  CircleAlert,
  FileWarning,
  Pill,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { verifyPrescription } from "@docbook/business-logic";
import { PublicPage } from "@/components/discovery/public-page";
import { formatDate, formatIstDateTime } from "@/lib/format-ist";
import { RxCodeForm } from "../rx-code-form";

type Props = { params: Promise<{ code: string }> };

export const metadata: Metadata = {
  title: "Verify a prescription",
  robots: { index: false, follow: false },
};

/** "Dolo 650" already says 650 mg. */
function nameHasStrength(name: string, strength: string) {
  const n = /\d+(\.\d+)?/.exec(strength)?.[0];
  return Boolean(n && new RegExp(`\\b${n}\\b`).test(name));
}

async function Content({ params }: Props) {
  await connection();
  const { code } = await params;
  const v = await verifyPrescription(prisma, code).catch(() => null);

  if (!v) {
    return (
      <section className="mx-auto flex max-w-xl flex-col gap-5 py-10">
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background text-destructive">
            <FileWarning className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="text-lg font-semibold">
              No prescription found for this code
            </h1>
            <p className="text-sm text-muted-foreground">
              Check the code printed beside the QR on the prescription and try
              again. Don&apos;t dispense from a prescription that can&apos;t be
              verified.
            </p>
          </div>
        </div>
        <RxCodeForm initial={code} />
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-5 py-8">
      {v.valid ? (
        <div className="flex items-start gap-3 rounded-2xl border border-hue-mint/30 bg-hue-mint-soft p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background/80 text-hue-mint">
            <BadgeCheck className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-lg font-semibold">Valid prescription</h1>
            <p className="text-sm text-muted-foreground">
              {v.rxNumber} · version {v.version} · signed{" "}
              {formatIstDateTime(v.signedAt)}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-hue-amber/30 bg-hue-amber-soft p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background/80 text-hue-amber">
            <CircleAlert className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-lg font-semibold">This version was replaced</h1>
            <p className="text-sm text-muted-foreground">
              The doctor changed {v.rxNumber} on{" "}
              {v.replacedAt ? formatIstDateTime(v.replacedAt) : "a later date"}.
              The latest is version {v.latestVersion}: ask the patient for the
              new copy before dispensing.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-teal-soft text-hue-teal">
            <Stethoscope className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Prescribed by</span>
            <span className="font-medium">{v.doctor.name}</span>
            {v.doctor.qualifications ? (
              <span className="text-sm text-muted-foreground">
                {v.doctor.qualifications}
              </span>
            ) : null}
            {v.doctor.registration ? (
              <span className="text-sm text-muted-foreground">
                {v.doctor.registration}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-sky-soft text-hue-sky">
            <ShieldCheck className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              Patient and visit
            </span>
            <span className="font-medium">{v.patientInitials}</span>
            <span className="text-sm text-muted-foreground">
              {formatDate(v.visitDate)}
              {v.issuedAt ? ` · ${v.issuedAt}` : ""}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Medicines on this version</h2>
        <ul className="flex flex-col divide-y divide-border">
          {v.items.map((it, i) => (
            <li key={i} className="flex items-start gap-3 py-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-hue-peach-soft text-hue-peach">
                <Pill className="size-4" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 font-medium">
                  <span>
                    {it.medicineName}
                    {it.strength && !nameHasStrength(it.medicineName, it.strength) ? ` ${it.strength}` : ""}
                  </span>
                  {it.quantity ? (
                    <span className="text-sm font-medium text-hue-teal tabular-nums">
                      Give {it.quantity}
                    </span>
                  ) : null}
                </span>
                <span className="text-sm text-muted-foreground">
                  {[it.genericName, it.frequency, it.duration]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-muted-foreground">
        Patient contact details are not shown here. Pharmacists: check the
        medicines above match the paper or PDF copy.{" "}
        <Link href="/rx" className="underline underline-offset-2">
          Check another code
        </Link>
      </p>
    </section>
  );
}

export default function VerifyRxPage(props: Props) {
  return (
    <PublicPage>
      <Suspense
        fallback={
          <div className="db-shimmer min-h-[50vh] rounded-3xl" aria-hidden />
        }
      >
        <Content {...props} />
      </Suspense>
    </PublicPage>
  );
}
