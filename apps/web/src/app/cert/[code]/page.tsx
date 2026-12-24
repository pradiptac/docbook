import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  Award,
  BadgeCheck,
  CalendarRange,
  CircleAlert,
  FileWarning,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { verifyCertificate } from "@docbook/business-logic";
import { PublicPage } from "@/components/discovery/public-page";
import { formatDate, formatDateKey, formatIstDateTime } from "@/lib/format-ist";

type Props = { params: Promise<{ code: string }> };

export const metadata: Metadata = {
  title: "Verify a medical certificate",
  robots: { index: false, follow: false },
};

async function Content({ params }: Props) {
  await connection();
  const { code } = await params;
  const v = await verifyCertificate(prisma, code).catch(() => null);

  if (!v) {
    return (
      <section className="mx-auto flex max-w-xl flex-col gap-5 py-10">
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background text-destructive">
            <FileWarning className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="text-lg font-semibold">
              No certificate found for this code
            </h1>
            <p className="text-sm text-muted-foreground">
              Check the code printed beside the QR on the certificate.
              Don&apos;t accept a certificate that can&apos;t be verified.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const period =
    v.restFrom && v.restTo
      ? `Rest from ${formatDateKey(v.restFrom)} to ${formatDateKey(v.restTo)} (${v.days} day${v.days === 1 ? "" : "s"})`
      : v.fitFrom
        ? `Fit to resume normal duties from ${formatDateKey(v.fitFrom)}`
        : null;

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-5 py-8">
      {v.valid ? (
        <div className="flex items-start gap-3 rounded-2xl border border-hue-mint/30 bg-hue-mint-soft p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background/80 text-hue-mint">
            <BadgeCheck className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-lg font-semibold">
              Valid {v.title.toLowerCase()}
            </h1>
            <p className="text-sm text-muted-foreground">
              {v.certNumber} · signed {formatIstDateTime(v.issuedAt)}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-hue-amber/30 bg-hue-amber-soft p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background/80 text-hue-amber">
            <CircleAlert className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-lg font-semibold">
              This certificate was withdrawn
            </h1>
            <p className="text-sm text-muted-foreground">
              {v.certNumber} · withdrawn by the doctor on{" "}
              {formatDate(v.revokedAt)}. Don&apos;t accept it.
            </p>
          </div>
        </div>
      )}

      {period ? (
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
            <CalendarRange className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">{v.title}</span>
            <span className="font-medium">{period}</span>
          </div>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-teal-soft text-hue-teal">
            <Stethoscope className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Issued by</span>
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
              {v.place ? ` · ${v.place}` : ""}
            </span>
          </div>
        </div>
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Award className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        For privacy, this page shows no diagnosis or contact details. Compare
        the name and dates with the printed certificate.
      </p>
    </section>
  );
}

export default function VerifyCertificatePage(props: Props) {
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
