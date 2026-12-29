"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Gift, Loader2, Share2, Wallet } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import type { ReferralSummary } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { rupees } from "@/components/offers/money";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDate } from "@/lib/format-ist";

const KIND_KEY: Record<string, MessageKey> = {
  EARN: "offers.ledgerEarn",
  SPEND: "offers.ledgerSpend",
  EXPIRE: "offers.ledgerExpire",
  REVERSE: "offers.ledgerReverse",
};

const STATUS_KEY: Record<string, MessageKey> = {
  PENDING: "offers.invitePending",
  REWARDED: "offers.inviteRewarded",
  BLOCKED: "offers.inviteBlocked",
  REVERSED: "offers.inviteReversed",
};

const REFERRAL_ERROR_KEYS: Record<string, MessageKey> = {
  SELF_REFERRAL: "offers.errSelfReferral",
  ALREADY_REFERRED: "offers.errAlreadyReferred",
  NOT_NEW: "offers.errNotNew",
  REFERRAL_NOT_FOUND: "offers.errReferralNotFound",
  VALIDATION_ERROR: "offers.errReferralNotFound",
};

function fmtDate(iso: string) {
  return formatDate(iso);
}

export function ReferClient({ data, origin }: { data: ReferralSummary; origin: string }) {
  const t = useT();
  const router = useRouter();
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [claimCode, setClaimCode] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const link = data.invitePath ? `${origin || (typeof window !== "undefined" ? window.location.origin : "")}${data.invitePath}` : "";
  const shareText = t("offers.shareText", { amount: rupees(data.creditPaise), code: data.code ?? "" });

  async function copy(what: "code" | "link") {
    const text = what === "code" ? (data.code ?? "") : link;
    await navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(what);
    setTimeout(() => setCopied(null), 1800);
  }

  async function share() {
    if (navigator.share) {
      await navigator.share({ title: t("offers.referTitle"), text: shareText, url: link }).catch(() => undefined);
    } else {
      await copy("link");
    }
  }

  async function claim(e: React.FormEvent) {
    e.preventDefault();
    setClaiming(true);
    setClaimMsg(null);
    const res = await fetch("/api/v1/me/referral/claim", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: claimCode.trim().toUpperCase() }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setClaiming(false);
    if (!res?.ok) {
      const key = body?.code ? REFERRAL_ERROR_KEYS[body.code] : undefined;
      setClaimMsg({ ok: false, text: key ? t(key) : (body?.message ?? t("offers.errGeneric")) });
      return;
    }
    setClaimMsg({ ok: true, text: t("offers.claimDone") });
    router.refresh();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        {data.enabled && data.code ? (
          <section className="uv-panel relative flex flex-col gap-4 overflow-hidden p-5">
            <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-brand-soft" />
            <div className="relative flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand ring-4 ring-card">
                <Gift className="size-5" aria-hidden />
              </span>
              <h2 className="font-heading text-lg font-semibold">{t("offers.yourCode")}</h2>
            </div>
            <div className="relative flex flex-wrap items-center gap-2">
              <span className="rounded-xl border border-dashed border-brand/50 bg-brand-soft/60 px-4 py-2 font-mono text-2xl font-semibold tracking-[0.2em] text-brand-ink">
                {data.code}
              </span>
              <button type="button" className="uv-btn-ghost h-10" onClick={() => void copy("code")}>
                {copied === "code" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied === "code" ? t("offers.copied") : t("offers.copyCode")}
              </button>
            </div>
            <div className="relative flex flex-col gap-1.5">
              <label htmlFor="invite-link" className="text-xs font-medium text-muted-foreground">
                {t("offers.inviteLink")}
              </label>
              <div className="flex gap-2">
                <input id="invite-link" readOnly value={link} className="uv-input h-10 min-w-0 flex-1 text-sm" onFocus={(e) => e.target.select()} />
                <button type="button" className="uv-btn-secondary h-10 shrink-0" onClick={() => void copy("link")}>
                  {copied === "link" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                  <span className="sr-only sm:not-sr-only">{copied === "link" ? t("offers.copied") : t("offers.copyLink")}</span>
                </button>
              </div>
            </div>
            <div className="relative flex flex-wrap gap-2">
              <button type="button" className="uv-btn-primary h-10" onClick={() => void share()}>
                <Share2 className="size-4" aria-hidden />
                {t("offers.share")}
              </button>
              <a
                className="uv-btn-ghost h-10"
                href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${link}`)}`}
                target="_blank"
                rel="noreferrer"
              >
                {t("offers.shareWhatsapp")}
              </a>
            </div>
            <ol className="relative grid gap-2 text-sm sm:grid-cols-3">
              {(["offers.step1", "offers.step2", "offers.step3"] as const).map((k, i) => (
                <li key={k} className="flex items-start gap-2 rounded-xl bg-muted/60 p-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">{i + 1}</span>
                  <span>{t(k, { amount: rupees(data.creditPaise), days: data.expiryDays })}</span>
                </li>
              ))}
            </ol>
            <p className="relative text-xs text-muted-foreground">
              {data.combineWithCoupon ? t("offers.termsCombine", { days: data.expiryDays }) : t("offers.termsNoCombine", { days: data.expiryDays })}
            </p>
          </section>
        ) : null}

        {data.canClaim ? (
          <form onSubmit={claim} className="uv-panel flex flex-col gap-3 p-5">
            <h2 className="font-heading text-base font-semibold">{t("offers.claimTitle")}</h2>
            <p className="text-xs text-muted-foreground">{t("offers.claimHint")}</p>
            <div className="flex gap-2">
              <input
                value={claimCode}
                onChange={(e) => setClaimCode(e.target.value)}
                placeholder={t("offers.claimPlaceholder")}
                aria-label={t("offers.claimPlaceholder")}
                className="uv-input h-10 min-w-0 flex-1 font-mono uppercase"
                maxLength={16}
              />
              <button type="submit" className="uv-btn-secondary h-10 shrink-0 disabled:opacity-50" disabled={claiming || claimCode.trim().length < 4}>
                {claiming ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {t("offers.apply")}
              </button>
            </div>
            {claimMsg ? (
              <p role={claimMsg.ok ? "status" : "alert"} className={`text-sm ${claimMsg.ok ? "text-brand" : "text-destructive"}`}>
                {claimMsg.text}
              </p>
            ) : null}
          </form>
        ) : null}

        <section className="uv-panel flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold">{t("offers.friends")}</h2>
            <span className="text-xs text-muted-foreground">
              {t("offers.friendsCount", { invited: data.counts.invited, rewarded: data.counts.rewarded })}
            </span>
          </div>
          {data.invites.length ? (
            <DataList
              listId="patient-invites"
              label={t("offers.friends")}
              cardsClassName="flex flex-col divide-y divide-border text-sm"
              columns={[
                { id: "name", header: t("patient.name") },
                { id: "status", header: t("table.colStatus") },
              ]}
              rows={data.invites.map((r) => ({
                id: r.id,
                cells: {
                  name: { v: r.name },
                  status: { v: t(STATUS_KEY[r.status] ?? "offers.invitePending") },
                },
                card: (
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="truncate">{r.name}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      r.status === "REWARDED" ? "bg-brand-soft text-brand-ink" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {t(STATUS_KEY[r.status] ?? "offers.invitePending")}
                  </span>
                </div>
                ),
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("offers.friendsNone")}</p>
          )}
        </section>
      </div>

      <section className="uv-panel flex h-fit flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Wallet className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">{t("offers.walletTitle")}</p>
            <p className="font-heading text-2xl font-semibold tabular-nums">{rupees(data.wallet.balancePaise)}</p>
          </div>
        </div>
        {data.wallet.nextExpiry ? (
          <p className="text-xs text-muted-foreground">
            {t("offers.walletExpiry", { amount: rupees(data.wallet.nextExpiry.paise), date: fmtDate(data.wallet.nextExpiry.at) })}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">{t("offers.walletHint")}</p>
        <h3 className="text-sm font-semibold">{t("offers.ledgerTitle")}</h3>
        {data.wallet.ledger.length ? (
          <DataList
            listId="patient-credits"
            label={t("offers.ledgerTitle")}
            cardsClassName="flex flex-col divide-y divide-border text-sm"
            columns={[
              { id: "date", header: t("engage.hDate") },
              { id: "kind", header: t("engage.hKind") },
              { id: "amount", header: `${t("table.colAmount")} (₹)`, align: "right" },
            ]}
            rows={data.wallet.ledger.map((e) => ({
              id: e.id,
              cells: {
                date: { v: fmtDate(e.createdAt), sort: String(e.createdAt) },
                kind: { v: t(KIND_KEY[e.kind] ?? "offers.ledgerEarn") },
                amount: { v: e.amountPaise / 100, node: `${e.amountPaise >= 0 ? "+" : "−"}${rupees(Math.abs(e.amountPaise))}` },
              },
              card: (
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="flex flex-col">
                  <span>{t(KIND_KEY[e.kind] ?? "offers.ledgerEarn")}</span>
                  <span className="text-xs text-muted-foreground">{fmtDate(e.createdAt)}</span>
                </span>
                <span className={`tabular-nums font-medium ${e.amountPaise >= 0 ? "text-brand" : "text-muted-foreground"}`}>
                  {e.amountPaise >= 0 ? "+" : "−"}
                  {rupees(Math.abs(e.amountPaise))}
                </span>
              </div>
              ),
            }))}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t("offers.ledgerNone")}</p>
        )}
      </section>
    </div>
  );
}
