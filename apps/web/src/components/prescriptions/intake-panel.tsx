"use client";

import { useState } from "react";
import { CheckCircle2, HeartPulse, Stethoscope } from "lucide-react";

type Vitals = Partial<
  Record<"bp" | "pulse" | "temp" | "spo2" | "weight" | "sugar", string>
>;
export type IntakeVisit = {
  id: string;
  startsAt: string;
  status: string;
  tokenNumber: number | null;
  patientName: string;
  chiefComplaint: string;
  vitals: Vitals;
};

const FIELDS = [
  {
    key: "bp",
    label: "BP",
    placeholder: "120/80",
    tone: "bg-hue-peach-soft text-hue-peach",
  },
  {
    key: "pulse",
    label: "Pulse",
    placeholder: "72",
    tone: "bg-hue-sky-soft text-hue-sky",
  },
  {
    key: "temp",
    label: "Temp °F",
    placeholder: "98.6",
    tone: "bg-hue-amber-soft text-hue-amber",
  },
  {
    key: "spo2",
    label: "SpO2 %",
    placeholder: "98",
    tone: "bg-hue-teal-soft text-hue-teal",
  },
  {
    key: "weight",
    label: "Weight kg",
    placeholder: "",
    tone: "bg-hue-mint-soft text-hue-mint",
  },
  {
    key: "sugar",
    label: "Sugar",
    placeholder: "",
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
] as const;

const STATUS: Record<string, string> = {
  CONFIRMED: "Booked",
  CHECKED_IN: "Waiting",
  IN_CONSULTATION: "With the doctor",
};

/**
 * For a doctor's assistant: record the reason for the visit and vitals for
 * today's patients, so they are ready when the doctor opens the consult.
 */
export function IntakePanel({ initial }: { initial: IntakeVisit[] }) {
  const [visits, setVisits] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    chiefComplaint: string;
    vitals: Vitals;
  }>({ chiefComplaint: "", vitals: {} });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{
    id: string;
    text: string;
    ok: boolean;
  } | null>(null);

  function open(v: IntakeVisit) {
    setOpenId(openId === v.id ? null : v.id);
    setDraft({ chiefComplaint: v.chiefComplaint, vitals: { ...v.vitals } });
    setMsg(null);
  }

  async function save(id: string) {
    setBusy(true);
    const res = await fetch(`/api/v1/doctors/me/intake/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(draft),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const j = (await res?.json().catch(() => null)) as {
        message?: string;
      } | null;
      return setMsg({
        id,
        text: j?.message ?? "Could not save. Try again.",
        ok: false,
      });
    }
    const saved = (await res.json()) as {
      chiefComplaint: string;
      vitals: Vitals;
    };
    setVisits((vs) => vs.map((v) => (v.id === id ? { ...v, ...saved } : v)));
    setOpenId(null);
    setMsg({
      id,
      text: "Saved. The doctor sees it when they open the visit.",
      ok: true,
    });
  }

  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4"
      aria-labelledby="intake-heading"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-hue-peach-soft text-hue-peach">
          <HeartPulse className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="intake-heading" className="text-base font-semibold">
            Vitals and complaints
          </h2>
          <p className="text-xs text-muted-foreground">
            Record these before the doctor sees the patient. Only the doctor
            diagnoses and signs the prescription.
          </p>
        </div>
      </div>

      {visits.length === 0 ? (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          No patients waiting on this day.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visits.map((v) => {
            const recorded = FIELDS.filter((f) => v.vitals[f.key]);
            const done = recorded.length > 0 || Boolean(v.chiefComplaint);
            return (
              <li
                key={v.id}
                className="rounded-xl border border-border p-3 text-sm"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-teal-soft text-sm font-semibold tabular-nums text-hue-teal">
                    {v.tokenNumber ?? (
                      <Stethoscope className="size-4" aria-hidden />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">
                      {v.patientName}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {STATUS[v.status] ?? v.status}
                      {v.chiefComplaint ? ` · ${v.chiefComplaint}` : ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="uv-btn-secondary h-9 text-sm"
                    aria-expanded={openId === v.id}
                    onClick={() => open(v)}
                  >
                    {done ? "Edit" : "Record vitals"}
                  </button>
                </div>

                {done && openId !== v.id ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-hue-mint-soft px-2 py-0.5 text-[11px] font-medium text-hue-mint">
                      <CheckCircle2 className="size-3" aria-hidden />
                      Recorded
                    </span>
                    {recorded.map((f) => (
                      <span
                        key={f.key}
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${f.tone}`}
                      >
                        {f.label.split(" ")[0]} {v.vitals[f.key]}
                      </span>
                    ))}
                  </div>
                ) : null}

                {openId === v.id ? (
                  <form
                    className="mt-3 flex flex-col gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void save(v.id);
                    }}
                  >
                    <label className="flex flex-col gap-1 text-xs font-medium">
                      Reason for visit
                      <input
                        className="uv-input h-9 text-sm"
                        placeholder="e.g. Fever for 3 days, cough"
                        value={draft.chiefComplaint}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            chiefComplaint: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {FIELDS.map((f) => (
                        <label
                          key={f.key}
                          className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground"
                        >
                          {f.label}
                          <input
                            className="uv-input h-9 text-sm text-foreground"
                            placeholder={f.placeholder}
                            inputMode={f.key === "bp" ? "text" : "decimal"}
                            value={draft.vitals[f.key] ?? ""}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                vitals: {
                                  ...d.vitals,
                                  [f.key]: e.target.value,
                                },
                              }))
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="uv-btn-primary h-9 text-sm"
                        disabled={busy}
                      >
                        {busy ? "Saving…" : "Save for the doctor"}
                      </button>
                      <button
                        type="button"
                        className="uv-btn-ghost h-9 text-sm"
                        onClick={() => setOpenId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : null}

                {msg?.id === v.id ? (
                  <p
                    role="status"
                    className={`mt-2 text-xs ${msg.ok ? "text-brand" : "text-destructive"}`}
                  >
                    {msg.text}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
