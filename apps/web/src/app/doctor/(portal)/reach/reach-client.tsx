"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Eye, Loader2, Megaphone, MousePointerClick } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { rupees } from "@/components/offers/money";
import { formatDate, formatDateKey } from "@/lib/format-ist";
import { DataList } from "@/components/ui/data-list/data-list";

type Pkg = { id: string; name: string; views: number; pricePaise: number; city: string | null; speciality: string | null; validityDays: number };
type Campaign = {
  id: string;
  package: string;
  status: string;
  city: string | null;
  speciality: string | null;
  viewsPurchased: number;
  viewsDelivered: number;
  remaining: number;
  clicks: number;
  pricePaise: number;
  startsAt: string | null;
  endsAt: string | null;
};
type Data = {
  approved: boolean;
  packages: Pkg[];
  campaigns: Campaign[];
  last30: { days: { date: string; impressions: number; clicks: number }[]; totals: Record<"featured" | "sponsored", { impressions: number; clicks: number }> };
};

const STATUS_KEY: Record<string, MessageKey> = {
  ACTIVE: "labs.reachActive",
  COMPLETED: "labs.reachDone",
  CANCELLED: "labs.stCancelled",
};

function Tile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="uv-panel flex flex-col gap-1 p-4">
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="font-heading text-2xl font-semibold tabular-nums">{value}</span>
    </div>
  );
}

export function ReachClient({ initial }: { initial: Data }) {
  const t = useT();
  const { locale } = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const idem = useRef<Record<string, string>>({});
  const d = initial;
  const fmt = (n: number) => n.toLocaleString(locale === "en" ? "en-IN" : `${locale}-IN`);
  const active = d.campaigns.filter((c) => c.status === "ACTIVE");
  // Delivered counts every package bought; remaining only the running ones.
  const delivered = d.campaigns.reduce((s, c) => s + Math.min(c.viewsDelivered, c.viewsPurchased), 0);
  const remaining = active.reduce((s, c) => s + c.remaining, 0);
  const sp = d.last30.totals.sponsored;
  const max = Math.max(1, ...d.last30.days.map((x) => x.impressions));

  async function buy(pkg: Pkg) {
    setBusy(pkg.id);
    setError(null);
    idem.current[pkg.id] ??= `reach-${crypto.randomUUID()}`;
    const res = await fetch("/api/v1/me/reach/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ packageId: pkg.id, idempotencyKey: idem.current[pkg.id] }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { payment?: { id: string }; message?: string } | null;
    if (!res?.ok || !body?.payment) {
      setBusy(null);
      delete idem.current[pkg.id];
      setError(body?.message ?? t("labs.errGeneric"));
      return;
    }
    router.push(`/pay/${encodeURIComponent(body.payment.id)}`);
  }

  return (
    <div className="flex flex-col gap-5">
      {params.get("paid") === "1" ? (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-success-soft px-4 py-3 text-sm">
          <Check className="size-4 text-brand" aria-hidden />
          {t("labs.reachPaid")}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={<Eye className="size-4" aria-hidden />} label={t("labs.reachDelivered")} value={fmt(delivered)} />
        <Tile icon={<Megaphone className="size-4" aria-hidden />} label={t("labs.reachRemaining")} value={fmt(remaining)} />
        <Tile icon={<MousePointerClick className="size-4" aria-hidden />} label={t("labs.reachClicks30")} value={fmt(sp.clicks)} />
        <Tile
          icon={<MousePointerClick className="size-4" aria-hidden />}
          label={t("labs.reachCtr")}
          value={sp.impressions ? `${((sp.clicks / sp.impressions) * 100).toFixed(1)}%` : "—"}
        />
      </div>

      <section className="uv-panel flex flex-col gap-3 p-4" aria-labelledby="chart">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="chart" className="text-base font-semibold">
            {t("labs.reachChart")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("labs.reachSplit", {
              sponsored: fmt(sp.impressions),
              featured: fmt(d.last30.totals.featured.impressions),
            })}
          </p>
        </div>
        <div className="flex h-32 items-end gap-[3px]" role="img" aria-label={t("labs.reachChartAlt", { views: fmt(sp.impressions + d.last30.totals.featured.impressions) })}>
          {d.last30.days.map((x) => (
            <div key={x.date} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${formatDateKey(x.date)}: ${x.impressions} / ${x.clicks}`}>
              <div className="rounded-t-[3px] bg-brand/80" style={{ height: `${Math.max(x.impressions ? 4 : 1, (x.impressions / max) * 100)}%`, opacity: x.impressions ? 1 : 0.25 }} />
            </div>
          ))}
        </div>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>{formatDateKey(d.last30.days[0]?.date ?? "")}</span>
          <span>{formatDateKey(d.last30.days.at(-1)?.date ?? "")}</span>
        </div>
      </section>

      {d.campaigns.length ? (
        <section className="flex flex-col gap-2.5" aria-labelledby="camps">
          <h2 id="camps" className="text-base font-semibold">
            {t("labs.reachCampaigns")}
          </h2>
          <DataList
            listId="doctor-reach-packages"
            label={t("labs.reachCampaigns")}
            columns={[
              { id: "package", header: t("labs.package") },
              { id: "status", header: t("table.colStatus") },
              { id: "speciality", header: t("qa.fSpeciality") },
              { id: "city", header: t("labs.city") },
              { id: "bought", header: t("table.colViewsBought"), align: "right" },
              { id: "delivered", header: t("labs.reachDelivered"), align: "right" },
              { id: "left", header: t("labs.reachRemaining"), align: "right" },
              { id: "clicks", header: t("table.colClicks"), align: "right" },
              { id: "price", header: t("labs.price") + " (₹)", align: "right" },
              { id: "until", header: t("tourism.req.validUntil") },
            ]}
            cardsClassName="flex flex-col gap-2"
            rows={d.campaigns.map((c) => {
              const pct = Math.round((c.viewsDelivered / Math.max(1, c.viewsPurchased)) * 100);
              return {
                id: c.id,
                cells: {
                  package: { v: c.package },
                  status: { v: t(STATUS_KEY[c.status] ?? "labs.reachActive") },
                  speciality: { v: c.speciality },
                  city: { v: c.city },
                  bought: { v: c.viewsPurchased, node: fmt(c.viewsPurchased) },
                  delivered: { v: c.viewsDelivered, node: fmt(c.viewsDelivered) },
                  left: { v: c.remaining, node: fmt(c.remaining) },
                  clicks: { v: c.clicks, node: fmt(c.clicks) },
                  price: { v: c.pricePaise / 100, node: rupees(c.pricePaise) },
                  until: { v: c.endsAt ? formatDate(c.endsAt) : null, sort: c.endsAt },
                },
                card: (
                  <div className="uv-panel flex flex-col gap-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{c.package}</span>
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">
                        {t(STATUS_KEY[c.status] ?? "labs.reachActive")}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {[c.speciality, c.city].filter(Boolean).join(" · ") || t("labs.reachEverywhere")}
                      {c.endsAt ? ` · ${t("labs.reachUntil", { date: formatDate(c.endsAt) })}` : ""}
                    </p>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-valuenow={c.viewsDelivered}
                      aria-valuemin={0}
                      aria-valuemax={c.viewsPurchased}
                      aria-label={c.package}
                    >
                      <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-sm tabular-nums">
                      {t("labs.reachProgress", { delivered: fmt(c.viewsDelivered), total: fmt(c.viewsPurchased), clicks: fmt(c.clicks) })}
                    </p>
                  </div>
                ),
              };
            })}
          />
        </section>
      ) : null}

      <section className="flex flex-col gap-2.5" aria-labelledby="pkgs">
        <div className="flex flex-col gap-0.5">
          <h2 id="pkgs" className="text-base font-semibold">
            {t("labs.reachBuy")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("labs.reachBuyHint")}</p>
        </div>
        {!d.approved ? <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm">{t("labs.reachNotApproved")}</p> : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {d.packages.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {d.packages.map((p) => (
              <li key={p.id} className="uv-panel flex flex-col gap-2 p-4">
                <span className="font-semibold">{p.name}</span>
                <span className="font-heading text-2xl font-semibold tabular-nums">{rupees(p.pricePaise)}</span>
                <span className="text-sm text-muted-foreground">
                  {t("labs.reachViews", { n: fmt(p.views) })} · {t("labs.reachValidity", { n: p.validityDays })}
                </span>
                <span className="text-xs text-muted-foreground">{[p.speciality, p.city].filter(Boolean).join(" · ") || t("labs.reachEverywhere")}</span>
                <button type="button" disabled={!d.approved || busy != null} onClick={() => void buy(p)} className="uv-btn-primary mt-1 h-10 disabled:opacity-60">
                  {busy === p.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                  {t("labs.reachBuyCta")}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("labs.reachNoPackages")}</p>
        )}
        <p className="text-xs text-muted-foreground">{t("labs.reachFairNote")}</p>
      </section>
    </div>
  );
}
