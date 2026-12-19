"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Award, BriefcaseMedical, ChevronDown, ChevronUp, GraduationCap, MessageCircleQuestion, Plus, Trash2, Users } from "lucide-react";

export type ProfileDetails = {
  educations: Array<{ degree: string; institution: string; startYear: number | null; endYear: number | null }>;
  experiences: Array<{ role: string; organisation: string; city: string | null; startYear: number; endYear: number | null }>;
  memberships: string[];
  awards: Array<{ title: string; awardedBy: string | null; year: number | null }>;
  faqs: Array<{ question: string; answer: string }>;
};

const MAX_FAQS = 5;
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR - 1959 }, (_, i) => THIS_YEAR - i);

function YearSelect({
  value,
  onChange,
  label,
  emptyLabel,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  label: string;
  emptyLabel: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <select
        className="uv-input h-10 text-sm text-foreground"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">{emptyLabel}</option>
        {YEARS.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

function Block({
  icon,
  title,
  hint,
  count,
  max,
  onAdd,
  addLabel,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  count: number;
  max: number;
  onAdd: () => void;
  addLabel: string;
  children: ReactNode;
}) {
  return (
    <section className="uv-panel flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">{icon}</span>
          <div>
            <h3 className="font-semibold text-foreground">{title}</h3>
            <p className="text-sm text-muted-foreground">{hint}</p>
          </div>
        </div>
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
          {count}/{max}
        </span>
      </div>
      {children}
      <button
        type="button"
        onClick={onAdd}
        disabled={count >= max}
        className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-sm font-medium text-foreground hover:border-brand/50 hover:text-brand disabled:opacity-50"
      >
        <Plus className="size-4" aria-hidden />
        {addLabel}
      </button>
    </section>
  );
}

function RowTools({ onUp, onDown, onRemove, label }: { onUp?: () => void; onDown?: () => void; onRemove: () => void; label: string }) {
  const cls = "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/[.06] disabled:opacity-30";
  return (
    <div className="flex shrink-0 items-center gap-0.5 self-end pb-1">
      <button type="button" className={cls} onClick={onUp} disabled={!onUp} aria-label={`Move ${label} up`}>
        <ChevronUp className="size-4" aria-hidden />
      </button>
      <button type="button" className={cls} onClick={onDown} disabled={!onDown} aria-label={`Move ${label} down`}>
        <ChevronDown className="size-4" aria-hidden />
      </button>
      <button type="button" className={`${cls} hover:text-destructive`} onClick={onRemove} aria-label={`Remove ${label}`}>
        <Trash2 className="size-4" aria-hidden />
      </button>
    </div>
  );
}

function move<T>(list: T[], i: number, by: number): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const copy = [...list];
  [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  return copy;
}

/**
 * Editor for the public profile timeline, memberships, awards and FAQs.
 * Used by doctors (their own profile) and by admins on a doctor's behalf.
 */
export function ProfileDetailsEditor({ endpoint, initial }: { endpoint: string; initial: ProfileDetails }) {
  const [data, setData] = useState<ProfileDetails>(initial);
  const [saved, setSaved] = useState<string>(() => JSON.stringify(initial));
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "ok" | "error"; text?: string }>({ kind: "idle" });
  const dirty = useMemo(() => JSON.stringify(data) !== saved, [data, saved]);

  function patch<K extends keyof ProfileDetails>(key: K, value: ProfileDetails[K]) {
    setData((d) => ({ ...d, [key]: value }));
    setStatus({ kind: "idle" });
  }

  async function save() {
    setStatus({ kind: "saving" });
    const res = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as (ProfileDetails & { message?: string }) | null;
    if (!res?.ok || !body) {
      setStatus({ kind: "error", text: body?.message ?? "Could not save. Check the highlighted entries and try again." });
      return;
    }
    const clean: ProfileDetails = {
      educations: body.educations,
      experiences: body.experiences,
      memberships: body.memberships,
      awards: body.awards,
      faqs: body.faqs,
    };
    setData(clean);
    setSaved(JSON.stringify(clean));
    setStatus({ kind: "ok", text: "Saved. Your public profile shows the changes now." });
  }

  const input = "uv-input h-10 text-sm text-foreground";

  return (
    <div className="flex flex-col gap-4">
      <Block
        icon={<GraduationCap className="size-4" aria-hidden />}
        title="Education"
        hint="Degrees and where you studied, newest first."
        count={data.educations.length}
        max={10}
        addLabel="Add education"
        onAdd={() => patch("educations", [...data.educations, { degree: "", institution: "", startYear: null, endYear: null }])}
      >
        {data.educations.map((e, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-3">
            <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_1.4fr_7rem_7rem]">
              <Field label="Degree">
                <input className={input} value={e.degree} maxLength={120} placeholder="MBBS" onChange={(ev) => patch("educations", data.educations.map((x, j) => (j === i ? { ...x, degree: ev.target.value } : x)))} />
              </Field>
              <Field label="Institution">
                <input className={input} value={e.institution} maxLength={200} placeholder="Medical college" onChange={(ev) => patch("educations", data.educations.map((x, j) => (j === i ? { ...x, institution: ev.target.value } : x)))} />
              </Field>
              <YearSelect label="From" emptyLabel="—" value={e.startYear} onChange={(v) => patch("educations", data.educations.map((x, j) => (j === i ? { ...x, startYear: v } : x)))} />
              <YearSelect label="To" emptyLabel="—" value={e.endYear} onChange={(v) => patch("educations", data.educations.map((x, j) => (j === i ? { ...x, endYear: v } : x)))} />
            </div>
            <RowTools
              label="education"
              onUp={i > 0 ? () => patch("educations", move(data.educations, i, -1)) : undefined}
              onDown={i < data.educations.length - 1 ? () => patch("educations", move(data.educations, i, 1)) : undefined}
              onRemove={() => patch("educations", data.educations.filter((_, j) => j !== i))}
            />
          </div>
        ))}
      </Block>

      <Block
        icon={<BriefcaseMedical className="size-4" aria-hidden />}
        title="Work experience"
        hint="Hospitals and clinics you have worked at. Leave “To” empty for your current role."
        count={data.experiences.length}
        max={15}
        addLabel="Add experience"
        onAdd={() =>
          patch("experiences", [...data.experiences, { role: "", organisation: "", city: null, startYear: THIS_YEAR, endYear: null }])
        }
      >
        {data.experiences.map((e, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-3">
            <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_1.2fr_0.8fr_6.5rem_6.5rem]">
              <Field label="Role">
                <input className={input} value={e.role} maxLength={120} placeholder="Consultant" onChange={(ev) => patch("experiences", data.experiences.map((x, j) => (j === i ? { ...x, role: ev.target.value } : x)))} />
              </Field>
              <Field label="Hospital or clinic">
                <input className={input} value={e.organisation} maxLength={200} onChange={(ev) => patch("experiences", data.experiences.map((x, j) => (j === i ? { ...x, organisation: ev.target.value } : x)))} />
              </Field>
              <Field label="City">
                <input className={input} value={e.city ?? ""} maxLength={80} onChange={(ev) => patch("experiences", data.experiences.map((x, j) => (j === i ? { ...x, city: ev.target.value || null } : x)))} />
              </Field>
              <YearSelect label="From" emptyLabel="—" value={e.startYear} onChange={(v) => patch("experiences", data.experiences.map((x, j) => (j === i ? { ...x, startYear: v ?? THIS_YEAR } : x)))} />
              <YearSelect label="To" emptyLabel="Present" value={e.endYear} onChange={(v) => patch("experiences", data.experiences.map((x, j) => (j === i ? { ...x, endYear: v } : x)))} />
            </div>
            <RowTools
              label="experience"
              onUp={i > 0 ? () => patch("experiences", move(data.experiences, i, -1)) : undefined}
              onDown={i < data.experiences.length - 1 ? () => patch("experiences", move(data.experiences, i, 1)) : undefined}
              onRemove={() => patch("experiences", data.experiences.filter((_, j) => j !== i))}
            />
          </div>
        ))}
      </Block>

      <Block
        icon={<Users className="size-4" aria-hidden />}
        title="Memberships"
        hint="Professional bodies you belong to."
        count={data.memberships.length}
        max={10}
        addLabel="Add membership"
        onAdd={() => patch("memberships", [...data.memberships, ""])}
      >
        {data.memberships.map((m, i) => (
          <div key={i} className="flex items-end gap-2">
            <Field label={`Membership ${i + 1}`}>
              <input className={`${input} w-full`} value={m} maxLength={160} placeholder="e.g. Indian Medical Association" onChange={(ev) => patch("memberships", data.memberships.map((x, j) => (j === i ? ev.target.value : x)))} />
            </Field>
            <RowTools
              label="membership"
              onUp={i > 0 ? () => patch("memberships", move(data.memberships, i, -1)) : undefined}
              onDown={i < data.memberships.length - 1 ? () => patch("memberships", move(data.memberships, i, 1)) : undefined}
              onRemove={() => patch("memberships", data.memberships.filter((_, j) => j !== i))}
            />
          </div>
        ))}
      </Block>

      <Block
        icon={<Award className="size-4" aria-hidden />}
        title="Awards and recognition"
        hint="Awards, fellowships and honours."
        count={data.awards.length}
        max={10}
        addLabel="Add award"
        onAdd={() => patch("awards", [...data.awards, { title: "", awardedBy: null, year: null }])}
      >
        {data.awards.map((a, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-3">
            <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1.4fr_1fr_7rem]">
              <Field label="Award">
                <input className={input} value={a.title} maxLength={160} onChange={(ev) => patch("awards", data.awards.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))} />
              </Field>
              <Field label="Given by">
                <input className={input} value={a.awardedBy ?? ""} maxLength={160} onChange={(ev) => patch("awards", data.awards.map((x, j) => (j === i ? { ...x, awardedBy: ev.target.value || null } : x)))} />
              </Field>
              <YearSelect label="Year" emptyLabel="—" value={a.year} onChange={(v) => patch("awards", data.awards.map((x, j) => (j === i ? { ...x, year: v } : x)))} />
            </div>
            <RowTools
              label="award"
              onUp={i > 0 ? () => patch("awards", move(data.awards, i, -1)) : undefined}
              onDown={i < data.awards.length - 1 ? () => patch("awards", move(data.awards, i, 1)) : undefined}
              onRemove={() => patch("awards", data.awards.filter((_, j) => j !== i))}
            />
          </div>
        ))}
      </Block>

      <Block
        icon={<MessageCircleQuestion className="size-4" aria-hidden />}
        title="Questions patients ask"
        hint={`Up to ${MAX_FAQS} short questions and answers, shown on your profile and to search engines.`}
        count={data.faqs.length}
        max={MAX_FAQS}
        addLabel="Add question"
        onAdd={() => patch("faqs", [...data.faqs, { question: "", answer: "" }])}
      >
        {data.faqs.map((f, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-3">
            <div className="grid min-w-0 flex-1 gap-2">
              <Field label="Question">
                <input className={input} value={f.question} maxLength={200} placeholder="Do you see children?" onChange={(ev) => patch("faqs", data.faqs.map((x, j) => (j === i ? { ...x, question: ev.target.value } : x)))} />
              </Field>
              <Field label="Answer">
                <textarea className="uv-input min-h-20 py-2 text-sm text-foreground" value={f.answer} maxLength={1000} onChange={(ev) => patch("faqs", data.faqs.map((x, j) => (j === i ? { ...x, answer: ev.target.value } : x)))} />
              </Field>
            </div>
            <RowTools
              label="question"
              onUp={i > 0 ? () => patch("faqs", move(data.faqs, i, -1)) : undefined}
              onDown={i < data.faqs.length - 1 ? () => patch("faqs", move(data.faqs, i, 1)) : undefined}
              onRemove={() => patch("faqs", data.faqs.filter((_, j) => j !== i))}
            />
          </div>
        ))}
      </Block>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 px-4 py-3 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.35)] backdrop-blur">
        <p
          className={`text-sm ${status.kind === "error" ? "text-destructive" : status.kind === "ok" ? "text-success" : "text-muted-foreground"}`}
          role={status.kind === "error" ? "alert" : "status"}
        >
          {status.text ?? (dirty ? "You have unsaved changes." : "Everything is saved.")}
        </p>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!dirty || status.kind === "saving"}
          className="uv-btn-primary h-10 px-5 text-sm font-semibold disabled:opacity-60"
        >
          {status.kind === "saving" ? "Saving…" : "Save profile details"}
        </button>
      </div>
    </div>
  );
}
