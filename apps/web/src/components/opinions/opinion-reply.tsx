"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, XCircle } from "lucide-react";

/** Doctor's answer box with "suggest a visit", and a decline-with-reason option. */
export function OpinionReply({ id }: { id: string }) {
  const router = useRouter();
  const [answer, setAnswer] = useState("");
  const [visit, setVisit] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function post(path: string, body: unknown) {
    setBusy(true);
    setErr(null);
    const r = await fetch(`/api/v1/doctors/me/opinions/${id}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) return setErr(j?.message ?? "Could not send.");
    router.refresh();
  }

  if (declining) {
    return (
      <div className="uv-panel flex flex-col gap-3 p-4">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Why can&apos;t you answer? The patient sees this and gets a full
          refund.
          <input
            className="uv-input h-10 text-sm text-foreground"
            maxLength={300}
            placeholder="For example: this needs an in-person exam"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="uv-btn-primary h-10 bg-destructive px-4"
            disabled={busy || reason.trim().length < 5}
            onClick={() => void post("decline", { reason })}
          >
            Decline and refund
          </button>
          <button
            type="button"
            className="uv-btn-ghost h-10 px-3"
            onClick={() => setDeclining(false)}
          >
            Back
          </button>
        </div>
        {err ? (
          <p role="alert" className="text-sm text-destructive">
            {err}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="uv-panel flex flex-col gap-3 p-4">
      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        Your answer
        <textarea
          className="uv-input min-h-40 py-2 text-sm leading-relaxed text-foreground"
          maxLength={4000}
          placeholder="What the reports show, what you'd advise, and what to watch for."
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
        <span className="self-end tabular-nums">
          {answer.trim().length}/4000
        </span>
      </label>
      <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-[var(--db-brand)]"
          checked={visit}
          onChange={(e) => setVisit(e.target.checked)}
        />
        Suggest the patient books a visit
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="uv-btn-primary inline-flex h-10 items-center gap-2 px-4"
          disabled={busy || answer.trim().length < 40}
          onClick={() => void post("answer", { answer, suggestVisit: visit })}
        >
          <Send className="size-4" aria-hidden />
          Send answer
        </button>
        <button
          type="button"
          className="uv-btn-ghost inline-flex h-10 items-center gap-2 px-3 text-destructive"
          onClick={() => setDeclining(true)}
        >
          <XCircle className="size-4" aria-hidden />
          Decline
        </button>
      </div>
      {err ? (
        <p role="alert" className="text-sm text-destructive">
          {err}
        </p>
      ) : null}
    </div>
  );
}
