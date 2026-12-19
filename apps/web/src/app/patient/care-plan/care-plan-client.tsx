"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, Check, HeartHandshake, Loader2, ShieldCheck, Stethoscope, Users } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import type { MyCarePlan } from "@docbook/business-logic";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { rupees } from "@/components/offers/money";

type Plan = MyCarePlan["plans"][number];
type Sub = NonNullable<MyCarePlan["subscription"]>;

const PERIOD_KEY: Record<string, MessageKey> = {
  MONTHLY: "offers.perMonth",
  QUARTERLY: "offers.perQuarter",
  YEARLY: "offers.perYear",
};

function fmtDate(iso: string | null, locale: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(locale === "en" ? "en-IN" : `${locale}-IN`, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function Meter({ label, used, total }: { label: string; used: number; total: number }) {
  const t = useT();
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted-foreground">{t("offers.usedOf", { used, total })}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={total} aria-label={label}>
        <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function PlanCard({ plan, onBuy, busy, disabled }: { plan: Plan; onBuy: (code: string) => void; busy: boolean; disabled: boolean }) {
  const t = useT();
  return (
    <li className="uv-panel flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <h3 className="font-heading text-lg font-semibold">{plan.name}</h3>
        {plan.description ? <p className="text-sm text-muted-foreground">{plan.description}</p> : null}
      </div>
      <p className="flex items-baseline gap-1">
        <span className="font-heading text-3xl font-semibold tabular-nums">{rupees(plan.pricePaise)}</span>
        <span className="text-sm text-muted-foreground">{t(PERIOD_KEY[plan.period] ?? "offers.perMonth")}</span>
      </p>
      <ul className="flex flex-col gap-2 text-sm">
        <li className="flex items-start gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          {t("offers.planConsultsMonth", { n: plan.consultsPerMonth })}
        </li>
        <li className="flex items-start gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          {t("offers.planConsultsDay", { n: plan.consultsPerDay })}
        </li>
        <li className="flex items-start gap-2">
          <Users className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          {plan.membersCovered > 1 ? t("offers.planMembersN", { n: plan.membersCovered - 1 }) : t("offers.planMembersSelf")}
        </li>
        <li className="flex items-start gap-2">
          <Stethoscope className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <span>{plan.specialities.length ? plan.specialities.join(", ") : t("offers.planAllSpecialities")}</span>
        </li>
      </ul>
      <button
        type="button"
        className="uv-btn-primary mt-auto h-10 w-full disabled:opacity-50"
        onClick={() => onBuy(plan.code)}
        disabled={busy || disabled}
        aria-busy={busy}
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {t("offers.planBuy")}
      </button>
    </li>
  );
}

export function CarePlanClient({ initial }: { initial: MyCarePlan }) {
  const t = useT();
  const { locale } = useLocale();
  const router = useRouter();
  const search = useSearchParams();
  const [data, setData] = useState(initial);
  const [buying, setBuying] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(search.get("paid") ? t("offers.planPaidBanner") : null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [saving, setSaving] = useState(false);
  const sub: Sub | null = data.subscription;
  const [members, setMembers] = useState<string[]>(sub?.coveredMemberIds ?? []);
  const idem = useRef<string | null>(null);

  async function buy(code: string) {
    setError(null);
    setBuying(code);
    idem.current ??= crypto.randomUUID();
    const res = await fetch("/api/v1/me/care-plan/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ planCode: code, idempotencyKey: `${code}:${idem.current}` }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    if (!res?.ok || !body?.payment?.id) {
      setBuying(null);
      setError(body?.message ?? t("offers.errGeneric"));
      return;
    }
    router.push(`/pay/${encodeURIComponent(body.payment.id)}`);
  }

  async function cancel() {
    setConfirmCancel(false);
    setError(null);
    const res = await fetch("/api/v1/me/care-plan/cancel", { method: "POST" }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    if (!res?.ok || !body) {
      setError(body?.message ?? t("offers.errGeneric"));
      return;
    }
    setData(body);
    setNotice(t("offers.planCancelDone"));
  }

  async function saveMembers() {
    setSaving(true);
    setError(null);
    const res = await fetch("/api/v1/me/care-plan/members", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ memberIds: members }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setSaving(false);
    if (!res?.ok || !body) {
      setError(body?.message ?? t("offers.errGeneric"));
      return;
    }
    setData(body);
    setNotice(t("offers.planMembersSaved"));
  }

  const others = data.family.filter((f) => f.relationship !== "SELF");
  const seats = sub ? sub.plan.membersCovered - 1 : 0;
  const dirty = sub ? [...members].sort().join() !== [...sub.coveredMemberIds].sort().join() : false;

  return (
    <div className="flex flex-col gap-6">
      {notice ? (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-brand/30 bg-brand-soft px-4 py-2.5 text-sm text-brand-ink">
          <ShieldCheck className="size-4 shrink-0" aria-hidden />
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {sub ? (
        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="uv-panel flex flex-col gap-5 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <HeartHandshake className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 className="font-heading text-lg font-semibold">{sub.plan.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {rupees(sub.plan.pricePaise)} {t(PERIOD_KEY[sub.plan.period] ?? "offers.perMonth")}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  sub.status === "ACTIVE" ? "bg-brand-soft text-brand-ink" : "bg-muted text-muted-foreground"
                }`}
              >
                {sub.status === "ACTIVE" ? t("offers.planActive") : t("offers.planEnding")}
              </span>
            </div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarClock className="size-4 shrink-0" aria-hidden />
              {sub.renews
                ? t("offers.planRenews", { date: fmtDate(sub.currentPeriodEnd, locale) })
                : t("offers.planEnds", { date: fmtDate(sub.currentPeriodEnd, locale) })}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Meter label={t("offers.planUsageMonth")} used={sub.usage.month} total={sub.plan.consultsPerMonth} />
              <Meter label={t("offers.planUsageDay")} used={sub.usage.day} total={sub.plan.consultsPerDay} />
            </div>
            <p className="text-xs text-muted-foreground">
              {sub.plan.specialities.length
                ? t("offers.planCoversList", { list: sub.plan.specialities.join(", ") })
                : t("offers.planAllSpecialities")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/consult" className="uv-btn-primary h-10">
                {t("offers.planStartConsult")}
              </Link>
              {sub.renews ? (
                <button type="button" className="uv-btn-ghost h-10" onClick={() => setConfirmCancel(true)}>
                  {t("offers.planCancel")}
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="uv-panel flex flex-col gap-3 p-5">
              <h2 className="font-heading text-base font-semibold">{t("offers.planMembersTitle")}</h2>
              <p className="text-xs text-muted-foreground">
                {seats > 0 ? t("offers.planMembersHint", { n: seats }) : t("offers.planMembersSelfOnly")}
              </p>
              {seats > 0 ? (
                others.length ? (
                  <>
                    <ul className="flex flex-col gap-1.5">
                      {others.map((f) => {
                        const on = members.includes(f.id);
                        const full = !on && members.length >= seats;
                        return (
                          <li key={f.id}>
                            <label className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-muted ${full ? "opacity-50" : "cursor-pointer"}`}>
                              <input
                                type="checkbox"
                                className="size-4 accent-brand"
                                checked={on}
                                disabled={full}
                                onChange={(e) =>
                                  setMembers((m) => (e.target.checked ? [...m, f.id] : m.filter((x) => x !== f.id)))
                                }
                              />
                              <span className="flex-1">{f.name}</span>
                              <span className="text-xs lowercase text-muted-foreground">{f.relationship}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    <button
                      type="button"
                      className="uv-btn-secondary h-9 w-fit disabled:opacity-50"
                      disabled={!dirty || saving}
                      onClick={() => void saveMembers()}
                    >
                      {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                      {t("common.save")}
                    </button>
                  </>
                ) : (
                  <p className="text-sm">
                    {t("offers.planNoFamily")}{" "}
                    <Link href="/patient/family" className="font-medium text-brand underline-offset-4 hover:underline">
                      {t("offers.planAddFamily")}
                    </Link>
                  </p>
                )
              ) : null}
            </div>
            <div className="uv-panel flex flex-col gap-3 p-5">
              <h2 className="font-heading text-base font-semibold">{t("offers.planRecent")}</h2>
              {sub.recent.length ? (
                <ul className="flex flex-col divide-y divide-border text-sm">
                  {sub.recent.map((u) => (
                    <li key={u.consultId} className="flex items-center justify-between gap-3 py-2">
                      <Link href={`/patient/consults/${u.consultId}`} className="truncate hover:underline">
                        {u.topic}
                      </Link>
                      <span className="shrink-0 text-xs text-muted-foreground">{fmtDate(u.createdAt, locale)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t("offers.planNoRecent")}</p>
              )}
            </div>
          </div>
        </section>
      ) : data.plans.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-lg font-semibold">{t("offers.planChoose")}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.plans.map((p) => (
              <PlanCard key={p.id} plan={p} onBuy={(c) => void buy(c)} busy={buying === p.code} disabled={buying != null} />
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{t("offers.planFinePrint")}</p>
        </section>
      ) : (
        <p className="uv-panel p-5 text-sm text-muted-foreground">{t("offers.planNone")}</p>
      )}

      <ConfirmDialog
        open={confirmCancel}
        title={t("offers.planCancel")}
        description={t("offers.planCancelConfirm", { date: sub ? fmtDate(sub.currentPeriodEnd, locale) : "" })}
        confirmLabel={t("offers.planCancel")}
        cancelLabel={t("offers.planKeep")}
        destructive
        onConfirm={() => void cancel()}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
