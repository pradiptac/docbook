"use client";

import { useState } from "react";
import {
  CalendarPlus,
  Camera,
  CheckCircle2,
  HeartPulse,
  Info,
  Phone,
  PhoneCall,
  Stethoscope,
} from "lucide-react";
import type { MyProceduresView } from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

type Plan = MyProceduresView["recovery"][number];
type Recovery = NonNullable<Plan["recovery"]>;
type Checkin = Recovery["checkins"][number];

const COPY = {
  en: {
    dayOf: (d: number, n: number) => `Day ${d} of ${n} after your procedure`,
    dayZero: "Today is the day of your procedure",
    afterOnly: "After your procedure",
    normal: "What is normal now",
    today: "How are you today?",
    pain: "Pain right now",
    painHint: "0 is no pain, 10 is the worst you can imagine",
    fever: "Fever (100.4°F / 38°C or more)?",
    feverShort: "Fever",
    yes: "Yes",
    no: "No",
    bleeding: "Bleeding",
    bleed: { none: "None", some: "A little", heavy: "A lot" },
    swelling: "Swelling or redness",
    swell: { none: "None", same: "Same or less", worse: "Getting worse" },
    note: "Anything else to tell your doctor? (optional)",
    photo: "Add a photo of the wound (optional)",
    save: "Save today's check-in",
    change: "Change today's answers",
    saved: "Thank you. Your check-in is saved.",
    painIs: (p: number) => `Pain ${p}/10`,
    callNow: "Please call the clinic now",
    callWhy: "Your answers show signs your doctor should know about today:",
    told: "Your doctor has been told.",
    call: "Call the clinic",
    noPhone: "Use the clinic's number from your visit or appointment message.",
    emergency: "If it feels like an emergency, call 112.",
    call112: "Call 112",
    days: "Your check-ins",
    review: (label: string, date: string) => `${label} due on ${date}`,
    book: "Book now",
    ended: "Daily check-ins have ended.",
    failed: "Could not save. Please try again.",
    photoFailed: "The check-in is saved, but the photo could not be added.",
    by: "Doctor",
    info: "About this procedure",
  },
  hi: {
    dayOf: (d: number, n: number) => `प्रक्रिया के बाद ${n} में से दिन ${d}`,
    dayZero: "आज आपकी प्रक्रिया का दिन है",
    afterOnly: "प्रक्रिया के बाद",
    normal: "अभी क्या सामान्य है",
    today: "आज आप कैसा महसूस कर रहे हैं?",
    pain: "अभी दर्द",
    painHint: "0 मतलब कोई दर्द नहीं, 10 मतलब सबसे ज़्यादा दर्द",
    fever: "बुख़ार (100.4°F / 38°C या ज़्यादा)?",
    feverShort: "बुख़ार",
    yes: "हाँ",
    no: "नहीं",
    bleeding: "ख़ून आना",
    bleed: { none: "बिल्कुल नहीं", some: "थोड़ा", heavy: "बहुत" },
    swelling: "सूजन या लाली",
    swell: { none: "नहीं", same: "उतनी ही या कम", worse: "बढ़ रही है" },
    note: "डॉक्टर को और कुछ बताना है? (वैकल्पिक)",
    photo: "घाव की फ़ोटो जोड़ें (वैकल्पिक)",
    save: "आज का हाल सेव करें",
    change: "आज के जवाब बदलें",
    saved: "धन्यवाद। आपका आज का हाल सेव हो गया।",
    painIs: (p: number) => `दर्द ${p}/10`,
    callNow: "कृपया अभी क्लिनिक को फ़ोन करें",
    callWhy: "आपके जवाबों में ऐसे लक्षण हैं जो डॉक्टर को आज पता होने चाहिए:",
    told: "आपके डॉक्टर को बता दिया गया है।",
    call: "क्लिनिक को फ़ोन करें",
    noPhone: "अपनी विज़िट या अपॉइंटमेंट संदेश में दिया क्लिनिक का नंबर इस्तेमाल करें।",
    emergency: "अगर आपात स्थिति लगे तो 112 पर फ़ोन करें।",
    call112: "112 पर फ़ोन करें",
    days: "आपके पिछले जवाब",
    review: (label: string, date: string) => `${label}: ${date}`,
    book: "अभी बुक करें",
    ended: "रोज़ का हाल बताने के दिन पूरे हो गए।",
    failed: "सेव नहीं हो सका। फिर से कोशिश करें।",
    photoFailed: "हाल सेव हो गया, पर फ़ोटो नहीं जुड़ पाई।",
    by: "डॉक्टर",
    info: "इस प्रक्रिया के बारे में",
  },
};

function painHue(pain: number, warn = false): Hue {
  if (warn) return "rose";
  return pain <= 3 ? "mint" : pain <= 6 ? "amber" : "peach";
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | null;
  options: { key: T; label: string; hue: Hue }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={value === o.key}
            onClick={() => onChange(o.key)}
            className={cn(
              "h-10 rounded-full border px-4 text-sm font-medium transition-colors",
              value === o.key
                ? cn(
                    HUE_TILE[o.hue],
                    "border-transparent ring-2 ring-current/30",
                  )
                : "border-border hover:bg-muted/60",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Plan J2: recovery at home: what is normal today, the daily check-in, warning signs, and the review visit. */
export function RecoveryCard({
  plan,
  lang,
}: {
  plan: Plan;
  lang: "en" | "hi";
}) {
  const c = COPY[lang];
  const [rec, setRec] = useState<Recovery>(plan.recovery!);
  const [editing, setEditing] = useState(!plan.recovery?.today);
  const [pain, setPain] = useState<number | null>(rec.today?.pain ?? null);
  const [fever, setFever] = useState<"yes" | "no" | null>(
    rec.today ? (rec.today.fever ? "yes" : "no") : null,
  );
  const [bleeding, setBleeding] = useState<"none" | "some" | "heavy" | null>(
    (rec.today?.bleeding as "none") ?? null,
  );
  const [swelling, setSwelling] = useState<"none" | "same" | "worse" | null>(
    (rec.today?.swelling as "none") ?? null,
  );
  const [note, setNote] = useState(rec.today?.note ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [phone, setPhone] = useState<string | null>(plan.phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const ready = pain != null && fever && bleeding && swelling;

  function putCheckin(ci: Checkin) {
    setRec((r) => ({
      ...r,
      today: ci,
      checkins: [...r.checkins.filter((x) => x.day !== ci.day), ci].sort(
        (a, b) => a.day - b.day,
      ),
    }));
  }

  async function save() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(
        `/api/v1/me/procedures/${plan.id}/checkin?lang=${lang}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            pain,
            fever: fever === "yes",
            bleeding,
            swelling,
            note,
          }),
        },
      );
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.checkin) throw new Error(j?.message ?? c.failed);
      putCheckin(j.checkin);
      if (j.phone) setPhone(j.phone);
      if (photo) {
        const fd = new FormData();
        fd.append("file", photo);
        const pr = await fetch(
          `/api/v1/me/procedures/${plan.id}/photo?lang=${lang}`,
          { method: "POST", body: fd },
        );
        const pj = await pr.json().catch(() => null);
        if (pr.ok && pj?.checkin) putCheckin(pj.checkin);
        else setError(pj?.message ?? c.photoFailed);
        setPhoto(null);
      }
      setEditing(false);
      setJustSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : c.failed);
    } finally {
      setBusy(false);
    }
  }

  const today = rec.today;
  return (
    <article
      id={plan.id}
      className="uv-panel flex scroll-mt-24 flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-xl",
            HUE_TILE.rose,
          )}
        >
          <HeartPulse className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">{plan.title}</h2>
          <p className="text-sm">
            {rec.active
              ? rec.day === 0
                ? c.dayZero
                : c.dayOf(rec.day, rec.days)
              : c.afterOnly}
          </p>
          {plan.forName ? (
            <p className="text-xs text-muted-foreground">{plan.forName}</p>
          ) : null}
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Stethoscope className="size-3" aria-hidden />
            {c.by}: {plan.doctorName}
          </p>
        </div>
      </div>

      {today?.warn && !editing ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-hue-rose/30 bg-hue-rose-soft p-4"
        >
          <p className="flex items-center gap-2 text-base font-semibold text-hue-rose">
            <PhoneCall className="size-5" aria-hidden />
            {c.callNow}
          </p>
          <div className="text-sm">
            <p>{c.callWhy}</p>
            <ul className="mt-1 list-disc ps-5 font-medium">
              {today.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <p className="mt-2">{c.told}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {phone ? (
              <a
                href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                className="uv-btn-primary inline-flex h-11 items-center gap-2 text-sm"
              >
                <Phone className="size-4" aria-hidden />
                {c.call} · {phone}
              </a>
            ) : (
              <p className="text-sm">{c.noPhone}</p>
            )}
            <a
              href="tel:112"
              className="uv-btn-secondary inline-flex h-11 items-center gap-2 text-sm"
            >
              {c.call112}
            </a>
          </div>
          <p className="text-xs">{c.emergency}</p>
        </div>
      ) : null}

      {rec.expectToday ? (
        <p className="flex items-start gap-2 rounded-xl bg-hue-sky-soft p-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
          <span>
            <span className="block font-semibold">{c.normal}</span>
            {rec.expectToday}
          </span>
        </p>
      ) : null}

      {rec.active ? (
        editing ? (
          <div className="flex flex-col gap-4 rounded-xl border border-border p-4">
            <h3 className="text-sm font-semibold">{c.today}</h3>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">{c.pain}</legend>
              <p className="mb-2 text-xs text-muted-foreground">{c.painHint}</p>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
                {Array.from({ length: 11 }, (_, n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={pain === n}
                    aria-label={c.painIs(n)}
                    onClick={() => setPain(n)}
                    className={cn(
                      "h-10 rounded-lg border text-sm font-semibold tabular-nums transition-colors",
                      pain === n
                        ? cn(
                            HUE_TILE[painHue(n)],
                            "border-transparent ring-2 ring-current/30",
                          )
                        : "border-border hover:bg-muted/60",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <Choice
              label={c.fever}
              value={fever}
              onChange={setFever}
              options={[
                { key: "no", label: c.no, hue: "mint" },
                { key: "yes", label: c.yes, hue: "rose" },
              ]}
            />
            <Choice
              label={c.bleeding}
              value={bleeding}
              onChange={setBleeding}
              options={[
                { key: "none", label: c.bleed.none, hue: "mint" },
                { key: "some", label: c.bleed.some, hue: "amber" },
                { key: "heavy", label: c.bleed.heavy, hue: "rose" },
              ]}
            />
            <Choice
              label={c.swelling}
              value={swelling}
              onChange={setSwelling}
              options={[
                { key: "none", label: c.swell.none, hue: "mint" },
                { key: "same", label: c.swell.same, hue: "sky" },
                { key: "worse", label: c.swell.worse, hue: "rose" },
              ]}
            />
            <label className="flex flex-col gap-1 text-sm font-medium">
              {c.note}
              <textarea
                className="uv-input field-sizing-content min-h-16 resize-none py-2 text-sm font-normal"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <label className="flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-sm hover:bg-muted/50">
              <Camera className="size-4 text-hue-teal" aria-hidden />
              {photo ? photo.name : c.photo}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="sr-only"
                onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              />
            </label>
            <button
              type="button"
              onClick={save}
              disabled={!ready || busy}
              className="uv-btn-primary inline-flex h-11 w-fit items-center gap-2 text-sm"
            >
              <CheckCircle2 className="size-4" aria-hidden />
              {c.save}
            </button>
          </div>
        ) : today ? (
          <div className="flex flex-col gap-2 rounded-xl bg-muted/50 p-3 text-sm">
            {justSaved && !today.warn ? (
              <p className="flex items-center gap-2 font-medium text-hue-mint">
                <CheckCircle2 className="size-4" aria-hidden />
                {c.saved}
              </p>
            ) : null}
            <p className="tabular-nums">
              {c.painIs(today.pain)} · {c.feverShort}:{" "}
              {today.fever ? c.yes : c.no} · {c.bleeding}:{" "}
              {c.bleed[today.bleeding as "none"] ?? today.bleeding} ·{" "}
              {c.swelling}:{" "}
              {c.swell[today.swelling as "none"] ?? today.swelling}
            </p>
            {today.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={today.photoUrl}
                alt=""
                className="size-24 rounded-lg object-cover"
              />
            ) : null}
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setJustSaved(false);
              }}
              className="uv-btn-secondary inline-flex h-9 w-fit items-center text-xs"
            >
              {c.change}
            </button>
          </div>
        ) : null
      ) : rec.days > 0 ? (
        <p className="text-sm text-muted-foreground">{c.ended}</p>
      ) : null}

      {rec.checkins.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{c.days}</h3>
          <div className="flex flex-wrap gap-1.5">
            {rec.checkins.map((ci) => (
              <span
                key={ci.id}
                title={ci.warn ? ci.reasons.join(", ") : undefined}
                className={cn(
                  "inline-flex flex-col items-center rounded-lg px-2.5 py-1 text-xs leading-tight tabular-nums",
                  HUE_TILE[painHue(ci.pain, ci.warn)],
                )}
              >
                <span>{ci.date.slice(0, 5)}</span>
                <span className="font-semibold">{ci.pain}/10</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {rec.review && rec.review.daysLeft >= 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-hue-teal-soft/60 p-3">
          <CalendarPlus className="size-5 shrink-0 text-hue-teal" aria-hidden />
          <p className="min-w-0 flex-1 text-sm font-medium tabular-nums">
            {c.review(rec.review.label, rec.review.date)}
          </p>
          {plan.bookHref ? (
            <a
              href={plan.bookHref}
              className="uv-btn-primary inline-flex h-9 items-center text-sm"
            >
              {c.book}
            </a>
          ) : null}
        </div>
      ) : null}

      <details className="rounded-xl bg-hue-lavender-soft/40 p-3 text-sm">
        <summary className="cursor-pointer font-semibold">{c.info}</summary>
        <div className="mt-2 flex flex-col gap-2 leading-relaxed">
          {plan.info.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
      </details>

      {!today?.warn || editing ? (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Phone className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {c.emergency}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </article>
  );
}
