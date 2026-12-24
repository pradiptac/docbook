"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, MessageSquareText, Stethoscope } from "lucide-react";
import { rupees } from "./opinion-ui";
import { formatDateKey } from "@/lib/format-ist";

type Doctor = {
  id: string;
  name: string;
  specialities: string[];
  feePaise: number;
  replyHours: number;
};
type Rec = {
  id: string;
  title: string;
  kind: string;
  recordDate: string;
  familyMemberId: string | null;
};
type Member = { id: string; name: string; self: boolean };

const KIND: Record<string, string> = {
  lab_report: "Lab report",
  scan: "Scan",
  prescription: "Prescription",
  bill: "Bill",
  discharge: "Discharge",
  other: "Other",
};

export function OpinionAsk({
  doctors,
  records,
  family,
  preselect,
}: {
  doctors: Doctor[];
  records: Rec[];
  family: Member[];
  preselect: string | null;
}) {
  const router = useRouter();
  const [doctorId, setDoctorId] = useState(
    preselect && doctors.some((d) => d.id === preselect) ? preselect : "",
  );
  const [member, setMember] = useState(family.find((f) => f.self)?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // One key per form, so a double tap or retry doesn't create two requests.
  const keyRef = useRef<string | null>(null);

  const doctor = doctors.find((d) => d.id === doctorId) ?? null;
  const selfId = family.find((f) => f.self)?.id ?? null;
  // Reports for the chosen person: their own, or the account owner's unassigned ones for "me".
  const shown = useMemo(
    () =>
      records.filter((r) =>
        member && member !== selfId
          ? r.familyMemberId === member
          : r.familyMemberId == null || r.familyMemberId === selfId,
      ),
    [records, member, selfId],
  );

  async function submit() {
    keyRef.current ??= crypto.randomUUID();
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/v1/me/opinions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        doctorProfileId: doctorId,
        question,
        recordIds: picked,
        familyMemberId: member && member !== selfId ? member : null,
        idempotencyKey: keyRef.current,
      }),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok) {
      setBusy(false);
      // A new attempt needs a new key once the old request has expired.
      if (j?.code === "OPINION_EXPIRED") keyRef.current = null;
      return setErr(j?.message ?? "Could not send. Try again.");
    }
    router.push(`/pay/${j.paymentId}`);
  }

  if (!doctors.length) {
    return (
      <p className="uv-panel p-4 text-sm text-muted-foreground">
        No doctors are giving written second opinions yet. Check back soon.
      </p>
    );
  }

  return (
    <div className="uv-panel flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
          <MessageSquareText className="size-4" aria-hidden />
        </span>
        <div className="flex flex-col">
          <h2 className="text-base font-semibold">Ask a doctor</h2>
          <p className="text-xs text-muted-foreground">
            You pay now. If the doctor declines or doesn&apos;t reply in time,
            you get a full refund.
          </p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Doctor
          <select
            className="uv-input h-10 text-sm text-foreground"
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
          >
            <option value="">Choose a doctor</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
                {d.specialities.length
                  ? ` · ${d.specialities.join(", ")}`
                  : ""}{" "}
                · {rupees(d.feePaise)}
              </option>
            ))}
          </select>
        </label>
        {family.length > 1 ? (
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Who is it about
            <select
              className="uv-input h-10 text-sm text-foreground"
              value={member}
              onChange={(e) => {
                setMember(e.target.value);
                setPicked([]);
              }}
            >
              {family.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {doctor ? (
        <p className="flex items-center gap-2 rounded-xl bg-hue-sky-soft px-3 py-2 text-xs text-hue-sky">
          <Stethoscope className="size-4 shrink-0" aria-hidden />
          {doctor.name} replies in writing within {doctor.replyHours} hours ·{" "}
          {rupees(doctor.feePaise)}
        </p>
      ) : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs font-medium text-muted-foreground">
          Reports to share ({picked.length} chosen, up to 10)
        </legend>
        {shown.length ? (
          <ul className="grid max-h-64 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {shown.map((r) => (
              <li key={r.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--db-brand)]"
                    checked={picked.includes(r.id)}
                    disabled={!picked.includes(r.id) && picked.length >= 10}
                    onChange={(e) =>
                      setPicked((p) =>
                        e.target.checked
                          ? [...p, r.id]
                          : p.filter((x) => x !== r.id),
                      )
                    }
                  />
                  <FileText
                    className="size-4 shrink-0 text-hue-teal"
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {r.title}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {KIND[r.kind] ?? "Record"} · {formatDateKey(r.recordDate)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
            No reports yet.{" "}
            <a
              href="/patient/health"
              className="font-medium text-brand hover:underline"
            >
              Upload one in Health record
            </a>{" "}
            first.
          </p>
        )}
      </fieldset>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Your question
        <textarea
          className="uv-input min-h-28 py-2 text-sm text-foreground"
          maxLength={2000}
          placeholder="For example: my doctor suggested knee surgery after this MRI. Is surgery needed, or can I try physiotherapy first?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <span className="self-end tabular-nums">
          {question.trim().length}/2000
        </span>
      </label>
      <p className="text-xs text-muted-foreground">
        A written opinion doesn&apos;t replace an examination. For an emergency,
        go to the nearest hospital.
      </p>
      {err ? (
        <p role="alert" className="text-sm text-destructive">
          {err}
        </p>
      ) : null}
      <button
        type="button"
        className="uv-btn-primary h-11 sm:w-fit sm:px-6"
        disabled={
          busy || !doctor || !picked.length || question.trim().length < 20
        }
        onClick={() => void submit()}
      >
        {busy
          ? "Sending…"
          : doctor
            ? `Continue to pay ${rupees(doctor.feePaise)}`
            : "Continue to pay"}
      </button>
    </div>
  );
}
