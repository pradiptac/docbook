"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Building2, Check, FileText, Home, Phone, Stethoscope } from "lucide-react";
import type { LabBookingDto } from "@docbook/business-logic";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LabStatusPill, LAB_STATUS_KEYS, rupees, slotLabel } from "@/components/labs/lab-ui";

const STEPS = ["BOOKED", "SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY", "COMPLETED"] as const;

export function LabOrderClient({ initial, reviewPackages = [] }: { initial: LabBookingDto; reviewPackages?: string[] }) {
  const t = useT();
  const { locale } = useLocale();
  const params = useSearchParams();
  const [b, setB] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reached = new Map(b.history.map((h) => [h.status, h.at]));
  const stepIdx = STEPS.indexOf(b.status as (typeof STEPS)[number]);

  async function cancel() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/me/lab-bookings/${encodeURIComponent(b.id)}/cancel`, { method: "POST" }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as (LabBookingDto & { message?: string }) | null;
    setBusy(false);
    setConfirm(false);
    if (!res?.ok || !body) {
      setError(body?.message ?? t("labs.errGeneric"));
      return;
    }
    setB(body);
  }

  const lines: [string, string, boolean?][] = [[t("labs.testsTotal"), rupees(b.itemsPaise)]];
  if (b.collectionFeePaise > 0) lines.push([t("labs.collectionFee"), rupees(b.collectionFeePaise)]);
  if (b.discountPaise > 0) lines.push([b.couponCode ? t("labs.couponLine", { code: b.couponCode }) : t("offers.discount"), `−${rupees(b.discountPaise)}`, true]);
  if (b.creditPaise > 0) lines.push([t("offers.creditUsed"), `−${rupees(b.creditPaise)}`, true]);

  return (
    <div className="flex flex-col gap-5">
      <Link href="/patient/lab-tests" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        {t("labs.myTitle")}
      </Link>
      {params.get("paid") === "1" && b.status === "BOOKED" ? (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-success-soft px-4 py-3 text-sm">
          <Check className="size-4 text-brand" aria-hidden />
          {t("labs.paidBanner")}
        </p>
      ) : null}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{b.lab.name}</h1>
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            {b.mode === "HOME" ? <Home className="size-4" aria-hidden /> : <Building2 className="size-4" aria-hidden />}
            {b.mode === "HOME" ? t("labs.modeHome") : t("labs.modeVisit")} · {slotLabel(b.slotStart, locale)} – {slotLabel(b.slotEnd, locale, false)}
          </p>
        </div>
        <LabStatusPill status={b.status} t={t} />
      </header>

      {b.status !== "CANCELLED" && b.status !== "PENDING_PAYMENT" ? (
        <ol className="uv-panel grid gap-3 p-4 sm:grid-cols-5" aria-label={t("labs.progress")}>
          {STEPS.map((s, i) => {
            const done = i <= stepIdx;
            return (
              <li key={s} className="flex items-center gap-2.5 sm:flex-col sm:items-start">
                <span
                  className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${done ? "bg-brand text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                  aria-hidden
                >
                  {done ? <Check className="size-4" /> : i + 1}
                </span>
                <span className="flex flex-col">
                  <span className={`text-sm ${done ? "font-semibold" : "text-muted-foreground"}`}>{t(LAB_STATUS_KEYS[s]!)}</span>
                  {reached.get(s) ? <span className="text-xs text-muted-foreground">{slotLabel(reached.get(s)!, locale)}</span> : null}
                </span>
              </li>
            );
          })}
        </ol>
      ) : null}

      {b.reportRecordId ? (
        <a
          href={`/api/v1/me/health-records/${encodeURIComponent(b.reportRecordId)}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 rounded-2xl border border-brand/40 bg-brand-soft/60 p-4 hover:bg-brand-soft"
        >
          <FileText className="size-6 text-brand" aria-hidden />
          <span className="flex flex-col">
            <span className="font-semibold">{t("labs.openReport")}</span>
            <span className="text-xs text-muted-foreground">{t("labs.reportSaved")}</span>
          </span>
        </a>
      ) : null}

      {reviewPackages.length ? (
        <section className="flex flex-col gap-3 rounded-2xl bg-hue-mint-soft p-4 sm:flex-row sm:items-center" aria-labelledby="doctor-review">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-hue-mint">
              <Stethoscope className="size-5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h2 id="doctor-review" className="text-sm font-semibold text-foreground">
                Your doctor review
              </h2>
              <p className="text-sm text-foreground/80">
                Your package ({reviewPackages.join(", ")}) includes a review of your results by the lab&apos;s doctor. The lab contacts you to
                arrange it. To talk to a doctor sooner, start an online consult (the usual consult fee applies).
              </p>
            </div>
          </div>
          <Link href="/consult" className="uv-btn-primary h-10 shrink-0 px-4 text-sm">
            Consult online
          </Link>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="uv-panel flex flex-col gap-2 p-4" aria-labelledby="tests">
          <h2 id="tests" className="text-base font-semibold">
            {t("labs.testsHeading")}
          </h2>
          <ul className="flex flex-col divide-y divide-border/70 text-sm">
            {b.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 py-2">
                <span>{i.name}</span>
                <span className="tabular-nums">{rupees(i.pricePaise)}</span>
              </li>
            ))}
          </ul>
          <dl className="flex flex-col gap-1 border-t border-border/70 pt-2 text-sm">
            {lines.map(([k, v, save]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className={`tabular-nums ${save ? "text-brand" : ""}`}>{v}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-dashed border-border/70 pt-1.5 font-semibold">
              <dt>{t("labs.total")}</dt>
              <dd className="tabular-nums">{rupees(b.totalPaise)}</dd>
            </div>
            {b.refundedPaise > 0 ? (
              <div className="flex justify-between gap-3 text-brand">
                <dt>{t("labs.refunded")}</dt>
                <dd className="tabular-nums">{rupees(b.refundedPaise)}</dd>
              </div>
            ) : null}
          </dl>
        </section>
        <section className="uv-panel flex flex-col gap-2 p-4 text-sm" aria-labelledby="where">
          <h2 id="where" className="text-base font-semibold">
            {b.mode === "HOME" ? t("labs.collectionAddress") : t("labs.labAddress")}
          </h2>
          <p>{b.mode === "HOME" ? [b.addressLine, b.pincode].filter(Boolean).join(", ") : b.lab.address}</p>
          {b.lab.phone ? (
            <a href={`tel:${b.lab.phone}`} className="inline-flex w-fit items-center gap-1.5 text-brand hover:underline">
              <Phone className="size-4" aria-hidden />
              {b.lab.phone}
            </a>
          ) : null}
          {b.status === "PENDING_PAYMENT" && b.payment ? (
            <Link href={`/pay/${b.payment.id}`} className="uv-btn-primary mt-2 h-10 w-fit">
              {t("labs.payNow")}
            </Link>
          ) : null}
          {b.status === "CANCELLED" && b.cancelReason ? <p className="text-muted-foreground">{b.cancelReason}</p> : null}
          {b.canCancel ? (
            <div className="mt-2 flex flex-col gap-1.5">
              <button type="button" onClick={() => setConfirm(true)} className="uv-btn-secondary h-10 w-fit">
                {t("labs.cancelOrder")}
              </button>
              <p className="text-xs text-muted-foreground">
                {b.paidPaise > 0 ? t("labs.cancelRefund", { percent: b.cancelRefundPercent, amount: rupees(b.cancelRefundPaise) }) : t("labs.cancelUnpaid")}
              </p>
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : null}
        </section>
      </div>
      <ConfirmDialog
        open={confirm}
        title={t("labs.cancelOrder")}
        description={b.paidPaise > 0 ? t("labs.cancelRefund", { percent: b.cancelRefundPercent, amount: rupees(b.cancelRefundPaise) }) : t("labs.cancelUnpaid")}
        confirmLabel={t("labs.cancelOrder")}
        cancelLabel={t("labs.keepOrder")}
        destructive
        onConfirm={() => {
          if (!busy) void cancel();
        }}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}
