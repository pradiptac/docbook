"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { CmsIcon } from "@/components/cms/cms-icons";
import { useT } from "@/components/i18n/locale-provider";
import { inr } from "@/components/consult/format";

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
      }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    if (!res?.ok) {
      setBusy(false);
      setError({ message: res?.status === 409 ? t("consult.alreadyOpen") : (body?.message ?? t("consult.sendFailed")), consultId: body?.consultId });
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
                  className={`group flex h-full w-full flex-col gap-2.5 rounded-2xl border bg-card p-3.5 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_14px_30px_-20px_rgb(15_42_40/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0 ${
                    picked === keyOf(o) ? "border-brand ring-2 ring-brand/20" : "border-border"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                      <CmsIcon name={o.icon} className="size-4.5" />
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">{inr(o.feePaise)}</span>
                  </span>
                  <span className="text-[15px] font-semibold leading-snug">{label(o)}</span>
                  <span className="mt-auto text-xs text-muted-foreground">{o.speciality.name}</span>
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
              {choice && choice.feePaise > 0 ? t("consult.payAndStart", { price: inr(choice.feePaise) }) : t("consult.startFree")}
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-brand" aria-hidden />
            {t("consult.step2", { min: timeoutMin })}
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
