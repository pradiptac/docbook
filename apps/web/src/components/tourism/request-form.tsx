"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, HeartPulse, Mail, Plane, Send, Stethoscope, type LucideIcon } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { DateField } from "@/components/forms/date-field";
import { Input } from "@/components/ui/input";
import { istDateKey } from "@/lib/format-ist";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { callTourism } from "./parts";

export type TripRequestValues = {
  treatmentInterest: string;
  /** A city, UNSURE, or "" when nothing is chosen. */
  city: string;
  travelFrom: string;
  travelTo: string;
  partySize: number;
  preferredLanguage: string;
  homeCountry: string;
  contactPhone: string;
  contactEmail: string;
  accessibilityNeeds: string;
  summary: string;
};

export type TripRequestOptions = {
  cities: string[];
  languages: { code: string; name: string }[];
  countries: { code: string; name: string }[];
  maxTravellers: number;
};

export const UNSURE = "__unsure";
type Field = keyof TripRequestValues;
type Errors = Partial<Record<Field, string>>;
type StepKey = "care" | "trip" | "contact" | "more";

const STEPS: { key: StepKey; icon: LucideIcon; hue: Hue; fields: Field[] }[] = [
  { key: "care", icon: Stethoscope, hue: "teal", fields: ["treatmentInterest", "city"] },
  { key: "trip", icon: Plane, hue: "sky", fields: ["travelFrom", "travelTo", "partySize", "preferredLanguage", "homeCountry"] },
  { key: "contact", icon: Mail, hue: "lavender", fields: ["contactPhone", "contactEmail"] },
  { key: "more", icon: HeartPulse, hue: "peach", fields: ["accessibilityNeeds", "summary"] },
];

const AREA =
  "min-h-24 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20";

/** A new request in short steps, or the same fields on one page to edit it. */
export function TripRequestForm({
  initial,
  options,
  caseId,
}: {
  initial: TripRequestValues;
  options: TripRequestOptions;
  /** Set to edit that request. */
  caseId?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const today = istDateKey();
  const editing = caseId !== undefined;
  const last = editing || step === STEPS.length - 1;
  const shown = editing ? STEPS : [STEPS[step]!];

  function set<K extends Field>(key: K, value: TripRequestValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function check(fields: Field[]): Errors {
    const v = values;
    const e: Errors = {};
    if (!v.treatmentInterest.trim()) e.treatmentInterest = t("tourism.eTreatment");
    if (!v.city) e.city = t("tourism.eCity");
    for (const key of ["travelFrom", "travelTo"] as const) {
      if (v[key] && v[key] < today && v[key] !== initial[key]) e[key] = t("tourism.eDatePast");
    }
    if (v.travelFrom && v.travelTo && v.travelTo < v.travelFrom) e.travelTo = t("tourism.eDateOrder");
    const phone = v.contactPhone.replace(/[\s().-]/g, "").replace(/^00/, "+");
    if (phone && !/^\+[1-9]\d{6,14}$/.test(phone)) e.contactPhone = t("tourism.ePhone");
    if (v.contactEmail.trim() && !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v.contactEmail.trim())) e.contactEmail = t("tourism.eEmail");
    if (!phone && !v.contactEmail.trim()) e.contactPhone = t("tourism.eContact");
    return Object.fromEntries(Object.entries(e).filter(([k]) => fields.includes(k as Field)));
  }

  function refuse(found: Errors): boolean {
    setErrors(found);
    const first = Object.keys(found)[0];
    if (!first) return false;
    document.getElementById(`trip-${first}`)?.focus();
    return true;
  }

  function go(to: number) {
    setFailed(null);
    setStep(to);
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function submit() {
    if (refuse(check(shown.flatMap((s) => s.fields)))) return;
    if (!last) return go(step + 1);
    setSaving(true);
    setFailed(null);
    const { city, ...rest } = values;
    const body = {
      ...rest,
      destinationCity: city === UNSURE ? null : city,
      cityUndecided: city === UNSURE,
      travelFrom: values.travelFrom || null,
      travelTo: values.travelTo || null,
      preferredLanguage: values.preferredLanguage || null,
      homeCountry: values.homeCountry || null,
    };
    const res = await callTourism<{ case: { id: string } }>(
      t,
      editing ? "PUT" : "POST",
      editing ? `cases/${caseId}` : "cases",
      body,
      "tourism.eTooManyCases",
    );
    if (!res.ok) {
      setSaving(false);
      setFailed(res.message);
      return;
    }
    router.replace(`/patient/medical-tourism/${res.data.case.id}`);
    router.refresh();
  }

  function field(key: Field, label: string, control: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode, hint?: string, optional = false) {
    const id = `trip-${key}`;
    const error = errors[key];
    const note = `${id}-note`;
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
          {optional ? <span className="ms-1.5 text-xs font-normal text-muted-foreground">{t("tourism.optional")}</span> : null}
        </label>
        {control({ id, ...(error ? { "aria-invalid": true as const } : {}), ...(error || hint ? { "aria-describedby": note } : {}) })}
        {error ? (
          <p id={note} role="alert" className="text-xs font-medium text-destructive">
            {error}
          </p>
        ) : hint ? (
          <p id={note} className="text-xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }

  const text = (key: "treatmentInterest" | "contactPhone" | "contactEmail", max: number, extra: { type?: string; autoComplete?: string; inputMode?: "tel" | "email" } = {}) =>
    function TextControl(props: { id: string }) {
      return <Input {...props} {...extra} value={values[key]} maxLength={max} onChange={(e) => set(key, e.target.value)} />;
    };
  const area = (key: "accessibilityNeeds" | "summary", max: number) =>
    function AreaControl(props: { id: string }) {
      return <textarea {...props} className={AREA} value={values[key]} maxLength={max} onChange={(e) => set(key, e.target.value)} />;
    };

  const body: Record<StepKey, ReactNode> = {
    care: (
      <>
        {field("treatmentInterest", t("tourism.fTreatment"), text("treatmentInterest", 160), t("tourism.fTreatmentHint"))}
        {field("city", t("tourism.fCity"), (p) => (
          <select {...p} className="uv-field h-10 text-sm max-md:min-h-11" value={values.city} onChange={(e) => set("city", e.target.value)}>
            <option value="" disabled>
              {t("tourism.choose")}
            </option>
            <option value={UNSURE}>{t("tourism.cityUnsure")}</option>
            {options.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        ), t("tourism.fCityHint"))}
      </>
    ),
    trip: (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("travelFrom", t("tourism.fFrom"), ({ id }) => <DateField id={id} value={values.travelFrom} min={today} onChange={(k) => set("travelFrom", k)} />, undefined, true)}
          {field("travelTo", t("tourism.fTo"), ({ id }) => <DateField id={id} value={values.travelTo} min={values.travelFrom || today} onChange={(k) => set("travelTo", k)} />, undefined, true)}
        </div>
        {field("partySize", t("tourism.fTravellers"), (p) => (
          <select {...p} className="uv-field h-10 text-sm max-md:min-h-11" value={values.partySize} onChange={(e) => set("partySize", Number(e.target.value))}>
            {Array.from({ length: options.maxTravellers }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        ), t("tourism.fTravellersHint"))}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("preferredLanguage", t("tourism.fLanguage"), (p) => (
            <select {...p} className="uv-field h-10 text-sm max-md:min-h-11" value={values.preferredLanguage} onChange={(e) => set("preferredLanguage", e.target.value)}>
              <option value="">{t("tourism.choose")}</option>
              {options.languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          ), undefined, true)}
          {field("homeCountry", t("tourism.fCountry"), (p) => (
            <select {...p} className="uv-field h-10 text-sm max-md:min-h-11" value={values.homeCountry} onChange={(e) => set("homeCountry", e.target.value)}>
              <option value="">{t("tourism.choose")}</option>
              {options.countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          ), undefined, true)}
        </div>
      </>
    ),
    contact: (
      <>
        <p className="text-sm text-muted-foreground">{t("tourism.contactHint")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("contactPhone", t("tourism.fPhone"), text("contactPhone", 40, { type: "tel", autoComplete: "tel", inputMode: "tel" }), t("tourism.fPhoneHint"))}
          {field("contactEmail", t("tourism.fEmail"), text("contactEmail", 254, { type: "email", autoComplete: "email", inputMode: "email" }))}
        </div>
      </>
    ),
    more: (
      <>
        {field("summary", t("tourism.fSummary"), area("summary", 2000), t("tourism.fSummaryHint"), true)}
        {field("accessibilityNeeds", t("tourism.fNeeds"), area("accessibilityNeeds", 500), t("tourism.fNeedsHint"), true)}
      </>
    ),
  };

  return (
    <form
      noValidate
      className="uv-panel flex flex-col gap-5 p-4 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!saving) void submit();
      }}
    >
      {editing ? null : (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">{t("tourism.stepOf", { n: step + 1, total: STEPS.length })}</p>
          <div className="flex gap-1.5" aria-hidden>
            {STEPS.map((s, i) => (
              <span key={s.key} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-brand" : "bg-muted")} />
            ))}
          </div>
        </div>
      )}
      {shown.map((s) => (
        <section key={s.key} className="flex flex-col gap-4" aria-labelledby={`trip-step-${s.key}`}>
          <div className="flex items-center gap-3">
            <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-2xl", HUE_TILE[s.hue])}>
              <s.icon className="size-5" aria-hidden />
            </span>
            <h2 id={`trip-step-${s.key}`} ref={editing ? undefined : heading} tabIndex={-1} className="text-base font-semibold outline-none">
              {t(`tourism.step.${s.key}`)}
            </h2>
          </div>
          {body[s.key]}
        </section>
      ))}
      {failed ? (
        <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm text-destructive">
          {failed}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {editing || step === 0 ? (
          <button type="button" className="uv-btn-ghost h-10 px-4 max-md:min-h-11" onClick={() => router.back()}>
            {t("tourism.close")}
          </button>
        ) : (
          <button type="button" className="uv-btn-ghost h-10 gap-1.5 px-4 max-md:min-h-11" onClick={() => go(step - 1)}>
            <ArrowLeft className="size-4" aria-hidden />
            {t("tourism.back")}
          </button>
        )}
        <button type="submit" disabled={saving} className="uv-btn-primary h-10 gap-1.5 px-5 max-md:min-h-11">
          {last && !editing ? <Send className="size-4" aria-hidden /> : null}
          {saving ? t("tourism.saving") : editing ? t("tourism.save") : last ? t("tourism.send") : t("tourism.continue")}
          {last ? null : <ArrowRight className="size-4" aria-hidden />}
        </button>
      </div>
    </form>
  );
}
