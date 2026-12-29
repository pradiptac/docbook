"use client";

import { MedicalSpot, spotForConcern } from "@/components/illustrations/medical-spots";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, HeartHandshake, Loader2, ShieldCheck } from "lucide-react";
import { CmsIcon } from "@/components/cms/cms-icons";
import { useT } from "@/components/i18n/locale-provider";
import { inr } from "@/components/consult/format";
import { OffersBox, type OfferChoice } from "@/components/offers/offers-box";
import { rupees } from "@/components/offers/money";
import { HUE_TILE, hueFor } from "@/lib/hues";

type CarePlanInfo = {
  name: string;
  monthLeft: number;
  dayLeft: number;
  /** Empty = every speciality. */
  specialitySlugs: string[];
  coveredMemberIds: string[];
};

const PLAN_ERROR_KEYS = {
  CARE_PLAN_DAY_LIMIT: "offers.planLimitDay",
  CARE_PLAN_MONTH_LIMIT: "offers.planLimitMonth",
  CARE_PLAN_NOT_COVERED: "offers.planNotForTopic",
  CARE_PLAN_MEMBER_NOT_COVERED: "offers.planNotForMember",
} as const;

type Option = {
  kind: "concern" | "speciality";
  slug: string;
  name: string;
  hindiName: string | null;
  icon: string | null;
  speciality: { slug: string; name: string };
  feePaise: number;
  doctorsOnline: number;
};

const keyOf = (o: Pick<Option, "kind" | "slug">) => `${o.kind}:${o.slug}`;

/** Concern tiles plus the start form: choose, describe, pay. */
export function ConsultStart({
  enabled,
  options,
  hindi,
  signedIn,
  isPatient,
  family,
  openConsultId,
  initialTopic,
  timeoutMin,
  carePlan = null,
}: {
  enabled: boolean;
  options: Option[];
  hindi: boolean;
  signedIn: boolean;
  isPatient: boolean;
  family: { id: string; name: string; relationship: string }[];
  openConsultId: string | null;
  initialTopic: string | null;
  timeoutMin: number;
  carePlan?: CarePlanInfo | null;
}) {
  const t = useT();
  const router = useRouter();
  const concerns = options.filter((o) => o.kind === "concern");
  const specialities = options.filter((o) => o.kind === "speciality");
  const initial =
    options.find((o) => keyOf(o) === initialTopic || o.slug === initialTopic) ?? concerns[0] ?? specialities[0] ?? null;
  const [picked, setPicked] = useState<string>(initial ? keyOf(initial) : "");
  const self = family.find((f) => f.relationship === "SELF");
  const [member, setMember] = useState<string>(self?.id ?? "");
  const [symptoms, setSymptoms] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; consultId?: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // One key per page visit, so a double click can't open two consults.
  const idem = useRef<string | null>(null);
  const choice = options.find((o) => keyOf(o) === picked) ?? null;
  const label = (o: Option) => (hindi && o.hindiName ? o.hindiName : o.name);
  const [offer, setOffer] = useState<OfferChoice>({ couponCode: null, useCredit: false, payablePaise: null });
  const [planOn, setPlanOn] = useState(true);
  // The plan covers this topic, this person and still has consults left today and this month.
  const planTopicOk = Boolean(carePlan && choice && (carePlan.specialitySlugs.length === 0 || carePlan.specialitySlugs.includes(choice.speciality.slug)));
  const planMemberOk = Boolean(carePlan && (!member || member === self?.id || carePlan.coveredMemberIds.includes(member)));
  const planLeft = carePlan ? Math.min(carePlan.monthLeft, carePlan.dayLeft) : 0;
  const planUsable = planTopicOk && planMemberOk && planLeft > 0 && Boolean(choice && choice.feePaise > 0);
  const usePlan = planUsable && planOn;
  const payable = offer.payablePaise ?? choice?.feePaise ?? 0;

  function pick(o: Option) {
    setPicked(keyOf(o));
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!choice) return;
    setBusy(true);
    setError(null);
    idem.current ??= crypto.randomUUID();
    const res = await fetch("/api/v1/consults", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...(choice.kind === "concern" ? { concernSlug: choice.slug } : { specialitySlug: choice.slug }),
        familyMemberId: member && member !== self?.id ? member : undefined,
        symptoms: symptoms.trim() || undefined,
        idempotencyKey: idem.current,
        ...(usePlan ? { useCarePlan: true } : { couponCode: offer.couponCode ?? undefined, useCredit: offer.useCredit || undefined }),
      }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    if (!res?.ok) {
      setBusy(false);
      // A failed attempt may be retried with other choices: use a fresh key.
      idem.current = null;
      const planKey = body?.code ? (PLAN_ERROR_KEYS as Record<string, string>)[body.code] : null;
      setError({
        message: planKey
          ? t(planKey as Parameters<typeof t>[0])
          : res?.status === 409 && body?.consultId
            ? t("consult.alreadyOpen")
            : (body?.message ?? t("consult.sendFailed")),
        consultId: body?.consultId,
      });
      return;
    }
    const paymentId = body?.checkout?.payment?.id as string | undefined;
    router.push(paymentId ? `/pay/${paymentId}` : `/patient/consults/${body.consult.id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      {openConsultId ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-brand/30 bg-brand-soft/60 px-4 py-3 text-sm">
          <span className="flex-1">{t("consult.alreadyOpen")}</span>
          <Link href={`/patient/consults/${openConsultId}`} className="uv-btn-primary h-9 px-4 text-sm">
            {t("consult.openIt")}
          </Link>
        </div>
      ) : null}

      {concerns.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="concerns">
          <h2 id="concerns" className="font-sans text-xl font-semibold tracking-[-0.01em]">
            {t("consult.pickConcern")}
          </h2>
          <ul className="db-stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {concerns.map((o, i) => (
              <li key={keyOf(o)} style={{ ["--i" as string]: i }}>
                <button
                  type="button"
                  onClick={() => pick(o)}
                  aria-pressed={picked === keyOf(o)}
                  className={`group flex h-full w-full gap-3 rounded-2xl border bg-card p-3.5 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_14px_30px_-20px_rgb(15_42_40/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0 ${
                    picked === keyOf(o) ? "border-brand ring-2 ring-brand/20" : "border-border"
                  }`}
                >
                  {spotForConcern(o.name, o.icon) ? (
                    <MedicalSpot name={spotForConcern(o.name, o.icon)!} className="size-10 shrink-0 self-start" />
                  ) : (
                    <span className={`inline-flex size-10 shrink-0 self-start items-center justify-center rounded-xl ${HUE_TILE[hueFor(o.name)]}`}>
                      <CmsIcon name={o.icon} className="size-4.5" />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                    <span className="text-[15px] font-semibold leading-snug">{label(o)}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">{inr(o.feePaise)}</span>
                    <span className="mt-auto text-xs text-muted-foreground">{o.speciality.name}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form ref={formRef} onSubmit={(e) => void start(e)} className="uv-panel flex flex-col gap-4 p-5" aria-labelledby="start-title">
        <h2 id="start-title" className="text-lg font-semibold">
          {t("consult.startTitle")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t("consult.topic")}
            <select value={picked} onChange={(e) => setPicked(e.target.value)} className="uv-input h-10 font-normal" required>
              {concerns.length ? (
                <optgroup label={t("consult.pickConcern")}>
                  {concerns.map((o) => (
                    <option key={keyOf(o)} value={keyOf(o)}>
                      {label(o)} · {inr(o.feePaise)}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              <optgroup label={t("consult.pickSpeciality")}>
                {specialities.map((o) => (
                  <option key={keyOf(o)} value={keyOf(o)}>
                    {label(o)} · {inr(o.feePaise)}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          {family.length > 1 ? (
            <label className="flex flex-col gap-1 text-sm font-medium">
              {t("consult.whoFor")}
              <select value={member} onChange={(e) => setMember(e.target.value)} className="uv-input h-10 font-normal">
                {family.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.relationship === "SELF" ? t("consult.myself") : `${f.name} (${f.relationship.toLowerCase()})`}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("consult.describe")}
          <textarea
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={t("consult.describePlaceholder")}
            className="uv-input py-2 font-normal"
          />
        </label>
        {signedIn && isPatient && enabled && choice && choice.feePaise > 0 && carePlan ? (
          <label
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm transition-colors ${
              usePlan ? "border-brand/40 bg-brand-soft/60" : "border-border bg-muted/40"
            } ${planUsable ? "cursor-pointer" : "opacity-80"}`}
          >
            <input
              type="checkbox"
              checked={usePlan}
              disabled={!planUsable}
              onChange={(e) => setPlanOn(e.target.checked)}
              className="mt-0.5 size-4 accent-brand"
            />
            <HeartHandshake className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{t("offers.useMyPlan", { n: carePlan.monthLeft })}</span>
              <span className="text-xs text-muted-foreground">
                {!planTopicOk
                  ? t("offers.planNotForTopic")
                  : !planMemberOk
                    ? t("offers.planNotForMember")
                    : carePlan.dayLeft <= 0
                      ? t("offers.planLimitDay")
                      : carePlan.monthLeft <= 0
                        ? t("offers.planLimitMonth")
                        : `${carePlan.name} · ${t("offers.planCovers")}`}
              </span>
            </span>
          </label>
        ) : null}
        {signedIn && isPatient && enabled && choice && choice.feePaise > 0 && !usePlan ? (
          <OffersBox
            target={{ kind: "instant_consult", ...(choice.kind === "concern" ? { concernSlug: choice.slug } : { specialitySlug: choice.slug }) }}
            onChange={setOffer}
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          {!enabled ? (
            <p className="text-sm text-muted-foreground">{t("consult.noneOnline")}</p>
          ) : !signedIn ? (
            <Link href="/login?next=/consult" className="uv-btn-primary h-11 gap-2 px-5 text-sm font-semibold">
              {t("consult.signInToStart")}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <button
              type="submit"
              disabled={busy || !choice || !isPatient || Boolean(openConsultId)}
              className="uv-btn-primary h-11 gap-2 px-5 text-sm font-semibold disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {usePlan
                ? t("offers.startWithPlan")
                : choice && choice.feePaise > 0
                  ? t("consult.payAndStart", { price: offer.payablePaise != null ? rupees(payable) : inr(choice.feePaise) })
                  : t("consult.startFree")}
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-brand" aria-hidden />
            {t(choice?.feePaise === 0 ? "consult.step2Free" : "consult.step2", { min: timeoutMin })}
          </span>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error.message}{" "}
            {error.consultId ? (
              <Link href={`/patient/consults/${error.consultId}`} className="font-medium underline">
                {t("consult.openIt")}
              </Link>
            ) : null}
          </p>
        ) : null}
      </form>
    </div>
  );
}
