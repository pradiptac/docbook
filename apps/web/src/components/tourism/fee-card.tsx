"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  CheckCheck,
  CircleAlert,
  CircleCheck,
  CreditCard,
  FileText,
  HandCoins,
  Info,
  IndianRupee,
  Percent,
  Route,
  Undo2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { TourismFeeDto, TourismFeeOffer, TourismFeeStatus, TourismFeeView } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { rupees } from "@/components/offers/money";
import { formatDate } from "@/lib/format-ist";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { callTourism, TourismCard, TourismFacts } from "./parts";

const LOOK: Record<TourismFeeStatus, { icon: LucideIcon; hue: Hue }> = {
  PAID: { icon: CircleCheck, hue: "mint" },
  REFUND_ON_WAY: { icon: Undo2, hue: "sky" },
  REFUND_CHECK: { icon: CircleAlert, hue: "amber" },
  PARTLY_REFUNDED: { icon: Undo2, hue: "lavender" },
  REFUNDED: { icon: CheckCheck, hue: "lavender" },
};

const pill = "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap";

function FeePill({ status }: { status: TourismFeeStatus }) {
  const t = useT();
  const { icon: Icon, hue } = LOOK[status];
  return (
    <span className={cn(pill, HUE_TILE[hue])}>
      <Icon className="size-3.5" aria-hidden />
      {t(`tourism.fee.status.${status}`)}
    </span>
  );
}

type Money = Pick<TourismFeeOffer, "feePaise" | "gstPaise" | "gstRateBps" | "totalPaise">;

function Amounts({ of, paidAt, refunded = 0 }: { of: Money; paidAt?: string | null; refunded?: number }) {
  const t = useT();
  return (
    <TourismFacts
      rows={[
        { icon: IndianRupee, label: t("tourism.fee.price"), value: rupees(of.feePaise) },
        ...(of.gstPaise ? [{ icon: Percent, label: t("tourism.fee.gst", { rate: of.gstRateBps / 100 }), value: rupees(of.gstPaise) }] : []),
        ...(refunded ? [{ icon: Undo2, label: t("tourism.fee.back"), value: rupees(refunded) }] : []),
        ...(paidAt ? [{ icon: CalendarCheck, label: t("tourism.fee.status.PAID"), value: formatDate(paidAt) }] : []),
      ]}
    />
  );
}

const STAGES = [
  { icon: UserRound, hue: "mint", label: "tourism.fee.stageNew", share: "refundNewPct" },
  { icon: Route, hue: "sky", label: "tourism.fee.stagePlanning", share: "refundPlanningPct" },
  { icon: CalendarCheck, hue: "peach", label: "tourism.fee.stageConfirmed", share: "refundConfirmedPct" },
] as const satisfies readonly { icon: LucideIcon; hue: Hue; label: MessageKey; share: keyof TourismFeeOffer }[];

/** What comes back at each stage, in rupees and percent. */
function RefundRules({ of }: { of: Pick<TourismFeeOffer, (typeof STAGES)[number]["share"] | "totalPaise"> }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("tourism.fee.refundTitle")}</h3>
      <ul className="flex flex-col gap-1.5">
        {STAGES.map(({ icon: Icon, hue, label, share }) => (
          <li key={share} className="flex items-center gap-2.5 text-sm">
            <span className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-lg", HUE_TILE[hue])}>
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">{t(label)}</span>
            <span className="text-right font-medium tabular-nums">
              {rupees(Math.floor((of.totalPaise * of[share]) / 100))}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">{of[share]}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Hint({ children }: { children: string }) {
  return (
    <p className="flex items-start gap-2 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
      {children}
    </p>
  );
}

function Offer({ caseId, offer, act }: { caseId: string; offer: TourismFeeOffer; act: boolean }) {
  const t = useT();
  const { locale } = useLocale();
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setError(null);
    const res = await callTourism<{ paymentId: string }>(t, "POST", `cases/${caseId}/fee`, {
      key: offer.key,
      textVersion: offer.textVersion,
      textLanguage: locale,
      confirmed: true,
    });
    if (res.ok) return router.push(`/pay/${encodeURIComponent(res.data.paymentId)}`);
    setBusy(false);
    setAgreed(false);
    setError(res.message);
    router.refresh();
  }

  return (
    <TourismCard
      icon={HandCoins}
      hue="mint"
      title={t("tourism.fee.title")}
      action={<span className="text-xl font-semibold tabular-nums">{rupees(offer.totalPaise)}</span>}
    >
      <Hint>{t("tourism.fee.textWhat")}</Hint>
      <Hint>{t("tourism.fee.textChoice")}</Hint>
      {offer.gstPaise ? <Amounts of={offer} /> : null}
      <RefundRules of={offer} />
      <Hint>{t("tourism.fee.textTeam")}</Hint>
      <Hint>{t("tourism.fee.textClosed")}</Hint>
      {act ? (
        <>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border-t border-border pt-2 text-sm font-medium">
            <input type="checkbox" className="size-4.5 shrink-0 accent-brand" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            {t("tourism.fee.agree")}
          </label>
          <button type="button" disabled={busy || !agreed} className="uv-btn-primary h-10 w-fit gap-1.5 px-4 text-sm max-md:min-h-11" onClick={() => void pay()}>
            <CreditCard className="size-4" aria-hidden />
            {t("tourism.fee.pay", { amount: rupees(offer.totalPaise) })}
          </button>
        </>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </TourismCard>
  );
}

function PaidFee({ fee, rules }: { fee: TourismFeeDto; rules: boolean }) {
  const t = useT();
  return (
    <TourismCard
      icon={HandCoins}
      hue="mint"
      title={t("tourism.fee.title")}
      hint={<span className="tabular-nums">{rupees(fee.totalPaise)}</span>}
      action={<FeePill status={fee.status} />}
    >
      <Amounts of={fee} paidAt={fee.paidAt} refunded={fee.refundedPaise} />
      {rules ? <RefundRules of={fee} /> : null}
      {fee.invoiceId ? (
        <a href={`/api/v1/invoices/${fee.invoiceId}/pdf`} target="_blank" rel="noreferrer" className="uv-btn-secondary h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11">
          <FileText className="size-4" aria-hidden />
          {t("tourism.fee.receipt")}
        </a>
      ) : null}
    </TourismCard>
  );
}

/** For the patient. Nothing while no fee is asked and none was paid. */
export function FeeCard({ caseId, view, act }: { caseId: string; view: TourismFeeView; act: boolean }) {
  return (
    <>
      {view.offer ? <Offer caseId={caseId} offer={view.offer} act={act} /> : null}
      {view.fees.map((f) => (
        <PaidFee key={f.id} fee={f} rules={f.status === "PAID" && view.cancelRefundPaise !== null} />
      ))}
    </>
  );
}

/** For the coordinator: paid or not, never how. */
export function DeskFeeCard({ view }: { view: TourismFeeView }) {
  const t = useT();
  if (!view.offer && !view.fees.length) return null;
  return (
    <TourismCard icon={HandCoins} hue="mint" title={t("tourism.fee.title")} hint={t("tourism.fee.staffHint")}>
      {view.offer ? (
        <p className="flex items-center justify-between gap-2 text-sm">
          <span className="font-medium tabular-nums">{rupees(view.offer.totalPaise)}</span>
          <span className={cn(pill, "bg-muted text-muted-foreground")}>
            <IndianRupee className="size-3.5" aria-hidden />
            {t("tourism.fee.notPaid")}
          </span>
        </p>
      ) : null}
      {view.fees.map((f) => (
        <div key={f.id} className="flex flex-col gap-1">
          <p className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium tabular-nums">{rupees(f.totalPaise)}</span>
            <FeePill status={f.status} />
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {[f.paidAt ? t("tourism.fee.paidOn", { date: formatDate(f.paidAt) }) : null, f.refundedPaise ? `${t("tourism.fee.back")}: ${rupees(f.refundedPaise)}` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      ))}
    </TourismCard>
  );
}
