import {
  CalendarClock,
  Gift,
  IndianRupee,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { formatFeePaise } from "@/lib/format-ist";

export type PriceRules = {
  patientCanCancel: boolean;
  patientCanReschedule: boolean;
  changeCutoffHours: number;
  maxReschedules: number;
  fullRefundHours: number;
  lateRefundPercent: number;
  source: "doctor" | "clinic";
};

export type PriceInfo = {
  platformFeeBps: number;
  depositPaise: number;
  followUpFreeDays: number;
  rules: Record<string, PriceRules>;
  insurers: string[];
};

function refundText(r: PriceRules): string {
  if (!r.patientCanCancel)
    return "Online cancellation is off. Call the clinic to change the visit.";
  if (r.fullRefundHours === 0 || r.lateRefundPercent === 100)
    return "Full refund if you cancel before the visit.";
  return `Full refund up to ${r.fullRefundHours} h before. After that, ${
    r.lateRefundPercent === 0 ? "no refund" : `${r.lateRefundPercent}% back`
  }.`;
}

function changeText(r: PriceRules): string {
  if (!r.patientCanReschedule) return "Rescheduling online is off.";
  return `Reschedule up to ${r.maxReschedules} time${r.maxReschedules === 1 ? "" : "s"}${
    r.changeCutoffHours > 0 ? `, until ${r.changeCutoffHours} h before` : ""
  }.`;
}

/**
 * What the visit costs and the money rules, before the patient books.
 * Every line is an icon beside its text.
 */
export function PriceBreakdown({
  feePaise,
  payOnline,
  inHandLabel,
  info,
  contextKey,
  forName,
}: {
  feePaise: number | null;
  payOnline: boolean;
  inHandLabel: string;
  info: PriceInfo;
  contextKey: string;
  /** Booking for someone you help. */
  forName?: string | null;
}) {
  const rules = info.rules[contextKey];
  if (feePaise == null) return null;
  const platform =
    payOnline && feePaise > 0 && info.platformFeeBps > 0
      ? Math.round((feePaise * info.platformFeeBps) / 10_000)
      : 0;
  const total = feePaise + platform;
  return (
    <section
      aria-label="Price and refund rules"
      className="flex flex-col gap-3 border-t border-border/60 pt-4 text-sm"
    >
      <h2 className="inline-flex items-center gap-2 font-semibold text-foreground">
        <span className="grid size-7 place-items-center rounded-lg bg-hue-teal-soft text-hue-teal">
          <ReceiptText className="size-4" aria-hidden />
        </span>
        What you pay
      </h2>
      <dl className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted-foreground">Consultation fee</dt>
          <dd className="font-medium tabular-nums text-foreground">
            {feePaise === 0 ? "Free" : formatFeePaise(feePaise)}
          </dd>
        </div>
        {platform > 0 ? (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">
              Platform fee (online only)
            </dt>
            <dd className="font-medium tabular-nums text-foreground">
              {formatFeePaise(platform)}
            </dd>
          </div>
        ) : null}
        {feePaise > 0 ? (
          <div className="flex items-baseline justify-between gap-3 border-t border-dashed border-border pt-1.5">
            <dt className="font-semibold text-foreground">
              {payOnline ? "Pay online now" : inHandLabel}
            </dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {formatFeePaise(total)}
            </dd>
          </div>
        ) : null}
      </dl>
      <ul className="flex flex-col gap-2 text-[13px] leading-snug">
        {forName ? (
          <li className="flex items-start gap-2">
            <Wallet
              className="mt-0.5 size-4 shrink-0 text-hue-peach"
              aria-hidden
            />
            <span>Booking for {forName}: the fee is paid at the visit.</span>
          </li>
        ) : null}
        {info.depositPaise > 0 ? (
          <li className="flex items-start gap-2">
            <IndianRupee
              className="mt-0.5 size-4 shrink-0 text-hue-amber"
              aria-hidden
            />
            <span>
              The doctor may ask for a {formatFeePaise(info.depositPaise)}{" "}
              deposit if a visit is missed without notice.
            </span>
          </li>
        ) : null}
        {rules ? (
          <>
            <li className="flex items-start gap-2">
              <RotateCcw
                className="mt-0.5 size-4 shrink-0 text-hue-sky"
                aria-hidden
              />
              <span>{refundText(rules)}</span>
            </li>
            <li className="flex items-start gap-2">
              <CalendarClock
                className="mt-0.5 size-4 shrink-0 text-hue-lavender"
                aria-hidden
              />
              <span>
                {changeText(rules)}{" "}
                {rules.source === "clinic" ? "Rules set by the clinic." : ""}
              </span>
            </li>
          </>
        ) : null}
        {info.followUpFreeDays > 0 ? (
          <li className="flex items-start gap-2">
            <Gift
              className="mt-0.5 size-4 shrink-0 text-hue-mint"
              aria-hidden
            />
            <span>
              Follow-up within {info.followUpFreeDays} days of this visit is
              free.
            </span>
          </li>
        ) : null}
        <li className="flex items-start gap-2">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-hue-teal"
            aria-hidden
          />
          <span>
            {info.insurers.length
              ? `Your ${info.insurers.join(", ")} policy: keep the bill and prescription to claim, if your plan covers OPD visits.`
              : "Have health insurance? Keep the bill and prescription to claim, if your plan covers OPD visits."}
          </span>
        </li>
      </ul>
    </section>
  );
}
