"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, ExternalLink, Eye, EyeOff, Plus, RotateCcw, Trash2, X } from "lucide-react";
import type { AdminTestGuideRow, TestGuideRange } from "@docbook/business-logic";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDate } from "@/lib/format-ist";

type Option = { value: string; label: string };
const input = "uv-input h-10 w-full rounded-lg text-sm";
const area = "uv-input min-h-20 w-full rounded-lg py-2 text-sm";
const button =
  "inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium hover:border-brand/50 disabled:opacity-50";
const split = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
      {hint ? <span className="text-xs font-normal text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export function TestGuideForm({
  test,
  groups,
  specialities,
  tracks,
  doctors,
}: {
  test: AdminTestGuideRow | null;
  groups: Option[];
  specialities: Option[];
  tracks: Option[];
  doctors: Option[];
}) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [f, setF] = useState({
    name: test?.name ?? "",
    aka: test?.aka.join("\n") ?? "",
    group: test?.group ?? "",
    sample: test?.sample ?? "Blood",
    speciality: test?.speciality ?? "",
    trackKey: test?.trackKey ?? "",
    measures: test?.measures ?? "",
    prepare: test?.prepare ?? "",
    why: test?.why.join("\n") ?? "",
    high: test?.high.join("\n") ?? "",
    low: test?.low.join("\n") ?? "",
    seeDoctor: test?.seeDoctor ?? "",
    sources: test?.sources.join("\n") ?? "",
  });
  const [ranges, setRanges] = useState<TestGuideRange[]>(test?.ranges ?? [{ who: "Adults", value: "" }]);
  const [yesNo, setYesNo] = useState(test?.yesNo ?? false);
  const [hospitalOnly, setHospitalOnly] = useState(test?.hospitalOnly ?? false);
  const [doctor, setDoctor] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const touch = () => {
    setDirty(true);
    setDone(null);
  };
  const bind = (key: keyof typeof f) => ({
    value: f[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = e.target.value;
      setF((old) => ({ ...old, [key]: value }));
      touch();
    },
  });

  async function send(method: string, body: unknown, message: string, then?: (row: AdminTestGuideRow) => void) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(`/api/v1/admin/test-guide${test ? `/${test.slug}` : ""}`, {
        method,
        headers: { "content-type": "application/json" },
        ...(body === null ? {} : { body: JSON.stringify(body) }),
      });
      const data = (await res.json().catch(() => null)) as (AdminTestGuideRow & { message?: string }) | null;
      if (!res.ok) {
        setError(data?.message ?? "Could not save. Try again.");
        return;
      }
      setDirty(false);
      setDone(message);
      if (then) then(data!);
      else router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    send(
      test ? "PUT" : "POST",
      {
        ...f,
        aka: split(f.aka),
        why: split(f.why),
        high: split(f.high),
        low: split(f.low),
        sources: split(f.sources),
        ranges,
        yesNo,
        hospitalOnly,
      },
      "Saved.",
      // A full load, so the next "Add test" starts empty.
      test ? undefined : (row) => window.location.assign(`/admin/test-guide/${row.slug}`),
    );

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      {confirmDialog}
      <form
        className="uv-panel flex flex-col gap-5 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <input className={input} required maxLength={120} placeholder="Ferritin" {...bind("name")} />
          </Field>
          <Field label="Sample">
            <input className={input} required maxLength={60} placeholder="Blood" {...bind("sample")} />
          </Field>
          <Field label="Topic">
            <select className={input} required {...bind("group")}>
              <option value="">Choose a topic</option>
              {groups.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Doctor to ask">
            <select className={input} required {...bind("speciality")}>
              <option value="">Choose a speciality</option>
              {specialities.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Other names" hint="One on each line. People can search by these.">
          <textarea className={area} rows={3} {...bind("aka")} />
        </Field>
        <Field label="What it measures">
          <textarea className={area} required maxLength={600} {...bind("measures")} />
        </Field>
        <Field label="Why it is done" hint="One reason on each line.">
          <textarea className={area} required rows={3} {...bind("why")} />
        </Field>
        <Field label="How to prepare">
          <textarea className={area} required maxLength={600} {...bind("prepare")} />
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-medium">Usual range</legend>
          {ranges.map((r, i) => {
            const set = (patch: Partial<TestGuideRange>) => {
              setRanges((old) => old.map((x, j) => (j === i ? { ...x, ...patch } : x)));
              touch();
            };
            return (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_2.5rem] gap-2">
                <input
                  className={input}
                  aria-label={`Range ${i + 1}: who it is for`}
                  placeholder="Women"
                  value={r.who}
                  maxLength={80}
                  onChange={(e) => set({ who: e.target.value })}
                />
                <input
                  className={input}
                  aria-label={`Range ${i + 1}: value with unit`}
                  placeholder="13 to 150 ng/mL"
                  value={r.value}
                  maxLength={120}
                  onChange={(e) => set({ value: e.target.value })}
                />
                <button
                  type="button"
                  className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive disabled:opacity-40"
                  aria-label={`Remove range ${i + 1}`}
                  disabled={ranges.length === 1}
                  onClick={() => {
                    setRanges((old) => old.filter((_, j) => j !== i));
                    touch();
                  }}
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className={`${button} self-start`}
            disabled={ranges.length >= 12}
            onClick={() => setRanges((old) => [...old, { who: "", value: "" }])}
          >
            <Plus className="size-4" aria-hidden />
            Add a range
          </button>
        </fieldset>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[var(--brand)]"
            checked={yesNo}
            onChange={(e) => {
              setYesNo(e.target.checked);
              touch();
            }}
          />
          The result is positive or negative, not a number
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={yesNo ? "If it is positive" : "If it is high"} hint="One meaning on each line.">
            <textarea className={area} required rows={4} {...bind("high")} />
          </Field>
          <Field label={yesNo ? "If it is negative" : "If it is low"} hint="One meaning on each line.">
            <textarea className={area} required rows={4} {...bind("low")} />
          </Field>
        </div>
        <Field label="When to see a doctor">
          <textarea className={area} required maxLength={600} {...bind("seeDoctor")} />
        </Field>
        <Field label="Sources" hint="Web addresses the facts were checked against, one on each line.">
          <textarea className={area} required rows={2} {...bind("sources")} />
        </Field>
        <Field label="Result to track" hint="Shows a link where patients save this result and see its trend.">
          <select className={input} {...bind("trackKey")}>
            <option value="">None</option>
            {tracks.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[var(--brand)]"
            checked={hospitalOnly}
            onChange={(e) => {
              setHospitalOnly(e.target.checked);
              touch();
            }}
          />
          Hospital test: do not show a booking link
        </label>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="uv-btn-primary h-10 rounded-full px-5 text-sm font-semibold disabled:opacity-50">
            {busy ? "Saving…" : test ? "Save" : "Add test"}
          </button>
          <p role="status" className="text-sm text-muted-foreground">
            {done ?? (dirty && test?.review ? "Saving changed text ends the doctor's review." : "")}
          </p>
        </div>
      </form>

      {test ? (
        <aside className="flex flex-col gap-4">
          <section className="uv-panel flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 font-semibold">
              <BadgeCheck className="size-5 text-hue-mint" aria-hidden />
              Doctor&apos;s review
            </h2>
            <p className="text-sm text-muted-foreground">
              {test.review
                ? `Reviewed by ${test.review.doctor} on ${formatDate(test.review.reviewedAt)}.`
                : test.reviewOutdated
                  ? "The text changed after the last review. A doctor needs to read it again."
                  : "No doctor has reviewed this page yet."}
            </p>
            <Field
              label="Doctor who read this page"
              hint="Their name is shown to patients. Pick someone only after they have read and agreed to this text."
            >
              <select className={input} value={doctor} onChange={(e) => setDoctor(e.target.value)}>
                <option value="">Choose a doctor</option>
                {doctors.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            {dirty ? <p className="text-xs text-muted-foreground">Save your changes first.</p> : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={button}
                disabled={!doctor || busy || dirty}
                onClick={() => void send("PATCH", { reviewerDoctorId: doctor }, "Review saved.")}
              >
                Mark as reviewed
              </button>
              {test.review ? (
                <button
                  type="button"
                  className={button}
                  disabled={busy || dirty}
                  onClick={() => void send("PATCH", { reviewerDoctorId: null }, "Review removed.")}
                >
                  Remove review
                </button>
              ) : null}
            </div>
          </section>
          <section className="uv-panel flex flex-col items-start gap-2 p-5">
            {test.hidden ? null : (
              <Link href={`/test-guide/${test.slug}`} target="_blank" className={button}>
                <ExternalLink className="size-4" aria-hidden />
                See the page
              </Link>
            )}
            <button
              type="button"
              className={button}
              disabled={busy || dirty}
              onClick={() => void send("PATCH", { hidden: !test.hidden }, test.hidden ? "Shown." : "Hidden.")}
            >
              {test.hidden ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
              {test.hidden ? "Show on the website" : "Hide from the website"}
            </button>
            {test.edited ? (
              <button
                type="button"
                className={button}
                disabled={busy}
                onClick={async () => {
                  if (await confirm({ title: "Go back to the built-in text?", description: "Your changes to this page will be lost." }))
                    await send("PATCH", { restore: true }, "Restored.");
                }}
              >
                <RotateCcw className="size-4" aria-hidden />
                Go back to the built-in text
              </button>
            ) : null}
            {!test.builtIn ? (
              <button
                type="button"
                className={button}
                disabled={busy}
                onClick={async () => {
                  if (await confirm({ title: `Delete ${test.name}?`, description: "The page will be gone from the guide." }))
                    await send("DELETE", null, "Deleted.", () => router.push("/admin/test-guide"));
                }}
              >
                <Trash2 className="size-4" aria-hidden />
                Delete test
              </button>
            ) : null}
          </section>
        </aside>
      ) : null}
    </div>
  );
}
