"use client";

import { useEffect, useRef, useState } from "react";
import { BadgePercent, Check, Loader2, Wallet, X } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { COUPON_ERROR_KEYS, rupees } from "./money";

export type OfferTarget =
  | { kind: "appointment"; appointmentId?: string; doctorSlug?: string; feePaise?: number | null }
  | { kind: "instant_consult"; concernSlug?: string; specialitySlug?: string }
  | { kind: "lab_order"; testIds: string[]; mode: "HOME" | "LAB_VISIT" };

export type OfferChoice = { couponCode: string | null; useCredit: boolean; payablePaise: number | null };

type Quote = {
  ok: boolean;
  error: { code: string; message: string } | null;
  listPaise: number;
  extraPaise: number;
  discountPaise: number;
  creditPaise: number;
  payablePaise: number;
  taxPaise: number;
  creditBalancePaise: number;
  creditBlockedByCoupon: boolean;
  combineAllowed: boolean;
  coupon: { code: string; description: string | null } | null;
};

/**
 * Checkout offers: a coupon code and the patient's referral credit, with the
 * price worked out by the server (fee, discount, credit, GST). The choice is
 * passed up and sent again with the order, where it is checked once more.
 */
export function OffersBox({
  target,
  onChange,
  compact = false,
  labels,
}: {
  target: OfferTarget;
  onChange: (choice: OfferChoice) => void;
  compact?: boolean;
  /** Wording for the price lines when they aren't a consultation fee. */
  labels?: { list?: string; extra?: string };
}) {
  const t = useT();
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<string | null>(null);
  const [useCredit, setUseCredit] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const targetKey = JSON.stringify(target);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  async function fetchQuote(nextCode: string | null, credit: boolean): Promise<Quote | null> {
    const mine = ++seq.current;
    setBusy(true);
    const res = await fetch("/api/v1/offers/quote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...JSON.parse(targetKey), couponCode: nextCode, useCredit: credit }),
    }).catch(() => null);
    const body = res?.ok ? ((await res.json().catch(() => null)) as Quote | null) : null;
    if (mine !== seq.current) return null;
    setBusy(false);
    if (!body) return null;
    setQuote(body);
    return body;
  }

  // Fresh price whenever what is being bought changes.
  useEffect(() => {
    let live = true;
    void (async () => {
      const q = await fetchQuote(applied, useCredit);
      if (!live || !q) return;
      if (applied && !q.ok) setApplied(null);
      onChangeRef.current({ couponCode: q.ok ? applied : null, useCredit, payablePaise: q.payablePaise });
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey]);

  function errorText(q: Quote | null) {
    const key = q?.error ? (COUPON_ERROR_KEYS as Record<string, string>)[q.error.code] : null;
    return key ? t(key as MessageKey) : t("offers.errGeneric");
  }

  async function apply() {
    const c = code.trim().toUpperCase();
    if (!c) return;
    setError(null);
    const q = await fetchQuote(c, useCredit);
    if (!q) {
      setError(t("offers.errGeneric"));
      return;
    }
    if (!q.ok) {
      setError(errorText(q));
      onChange({ couponCode: null, useCredit, payablePaise: q.payablePaise });
      return;
    }
    setApplied(c);
    onChange({ couponCode: c, useCredit, payablePaise: q.payablePaise });
  }

  async function removeCoupon() {
    setApplied(null);
    setCode("");
    setError(null);
    const q = await fetchQuote(null, useCredit);
    onChange({ couponCode: null, useCredit, payablePaise: q?.payablePaise ?? null });
  }

  async function toggleCredit(next: boolean) {
    setUseCredit(next);
    const q = await fetchQuote(applied, next);
    onChange({ couponCode: applied, useCredit: next, payablePaise: q?.payablePaise ?? null });
  }

  const balance = quote?.creditBalancePaise ?? 0;
  const lines: { label: string; value: string; tone?: "save" }[] = [];
  if (quote) {
    lines.push({ label: labels?.list ?? t("offers.fee"), value: rupees(quote.listPaise) });
    if (quote.extraPaise > 0) lines.push({ label: labels?.extra ?? t("offers.platformFee"), value: rupees(quote.extraPaise) });
    if (quote.discountPaise > 0) lines.push({ label: t("offers.discount"), value: `−${rupees(quote.discountPaise)}`, tone: "save" });
    if (quote.creditPaise > 0) lines.push({ label: t("offers.creditUsed"), value: `−${rupees(quote.creditPaise)}`, tone: "save" });
  }

  return (
    <div className={`flex flex-col gap-3 rounded-2xl border border-border bg-card ${compact ? "p-3" : "p-4"}`}>
      {applied && quote?.coupon ? (
        <div className="flex items-center gap-2 rounded-xl bg-brand-soft/70 px-3 py-2 text-sm text-brand-ink">
          <BadgePercent className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">{t("offers.couponApplied", { code: applied, amount: rupees(quote.discountPaise) })}</span>
          <button type="button" onClick={() => void removeCoupon()} className="inline-flex size-7 items-center justify-center rounded-full hover:bg-brand/10" aria-label={t("offers.remove")}>
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        // Not a <form>: this box sits inside the booking and consult forms, and
        // nested forms make Apply submit the outer one.
        <div className="flex flex-col gap-1.5">
          <label htmlFor="coupon-code" className="text-xs font-medium text-muted-foreground">
            {t("offers.couponLabel")}
          </label>
          <div className="flex gap-2">
            <input
              id="coupon-code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24));
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void apply();
                }
              }}
              placeholder={t("offers.couponPlaceholder")}
              autoComplete="off"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "coupon-error" : undefined}
              className="uv-input h-9 min-w-0 flex-1 font-mono text-sm uppercase tracking-wide"
            />
            <button type="button" onClick={() => void apply()} disabled={busy || code.trim().length < 3} className="uv-btn-secondary h-9 px-3 text-sm disabled:opacity-50">
              {busy && code ? <Loader2 className="size-4 animate-spin" aria-hidden /> : t("offers.apply")}
            </button>
          </div>
          {error ? (
            <p id="coupon-error" role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      )}

      {balance > 0 ? (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={useCredit} onChange={(e) => void toggleCredit(e.target.checked)} className="size-4 accent-brand" />
          <Wallet className="size-4 text-brand" aria-hidden />
          <span className="flex-1">{t("offers.useCredit", { amount: rupees(balance) })}</span>
        </label>
      ) : null}
      {quote?.creditBlockedByCoupon ? <p className="text-xs text-muted-foreground">{t("offers.creditNoCombine")}</p> : null}

      {quote ? (
        <dl className="flex flex-col gap-1 border-t border-border/70 pt-3 text-sm">
          {lines.map((l) => (
            <div key={l.label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{l.label}</dt>
              <dd className={`tabular-nums ${l.tone === "save" ? "font-medium text-brand" : ""}`}>{l.value}</dd>
            </div>
          ))}
          <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-dashed border-border/70 pt-2">
            <dt className="font-semibold">{t("offers.youPay")}</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {busy ? <Loader2 className="inline size-4 animate-spin text-muted-foreground" aria-hidden /> : null} {rupees(quote.payablePaise)}
            </dd>
          </div>
          {quote.taxPaise > 0 ? (
            <p className="flex items-center gap-1 text-right text-xs text-muted-foreground">
              <Check className="size-3 text-brand" aria-hidden />
              {t("offers.inclGst", { amount: rupees(quote.taxPaise) })}
            </p>
          ) : null}
        </dl>
      ) : null}
    </div>
  );
}
