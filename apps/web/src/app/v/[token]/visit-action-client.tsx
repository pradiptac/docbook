"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarCheck, CalendarDays, CircleCheck, Home, MapPin, Stethoscope, Video } from "lucide-react";
import type { visitActionInfo } from "@docbook/business-logic";

type Info = NonNullable<Awaited<ReturnType<typeof visitActionInfo>>>;

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

function whenLabel(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  });
}

function refundLine(info: Info): string {
  if (info.paidPaise <= 0) return "Nothing was paid online, so there is nothing to refund.";
  if (info.refundPercent >= 100) return `You get a full refund of ${rupees(info.refundPaise)}.`;
  if (info.refundPaise <= 0) return "Cancelling now is not refunded under this clinic's policy.";
  return `You get ${rupees(info.refundPaise)} back (${info.refundPercent}% of ${rupees(info.paidPaise)}) under this clinic's policy.`;
}

export function VisitActionClient({
  token,
  info,
  reasons,
}: {
  token: string;
  info: Info;
  reasons: { value: string; label: string }[];
}) {
  const [state, setState] = useState<"idle" | "confirmed" | "cancelling" | "cancelled">(
    info.status === "CANCELLED" ? "cancelled" : info.patientConfirmedAt ? "confirmed" : "idle",
  );
  const [wasConfirmed, setWasConfirmed] = useState(Boolean(info.patientConfirmedAt));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refund, setRefund] = useState<string | null>(null);

  async function post(path: string, body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/public/visit-action${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, ...body }),
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setError(typeof json.message === "string" ? json.message : "Something went wrong. Please try again.");
        return null;
      }
      return json;
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (await post("/confirm", {})) {
      setWasConfirmed(true);
      setState("confirmed");
    }
  }

  async function cancel() {
    if (!reason) {
      setError("Pick a reason.");
      return;
    }
    const res = await post("/cancel", { reason });
    if (!res) return;
    const r = res.refund as { refundedPaise?: number; pending?: boolean } | undefined;
    setRefund(
      r?.refundedPaise
        ? `A refund of ${rupees(r.refundedPaise)} has started. It usually reaches your account in 5–7 working days.`
        : r?.pending
          ? "Your refund is being processed. We will let you know when it is done."
          : null,
    );
    setState("cancelled");
  }

  const ModeIcon = info.modality === "TELEMEDICINE" ? Video : info.homeVisit ? Home : MapPin;
  const modeLabel = info.modality === "TELEMEDICINE" ? "Video visit" : info.homeVisit ? "Home visit" : "In-clinic visit";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="uv-label">Your visit</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          {state === "confirmed"
            ? "Thanks, see you there"
            : state === "cancelled"
              ? "Your visit is cancelled"
              : `Hello ${info.patientName.split(/\s+/)[0]}, are you still coming?`}
        </h1>
      </div>

      <section className="uv-panel flex flex-col gap-3 p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hue-teal-soft text-hue-teal">
            <Stethoscope className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-medium">{info.doctorName}</p>
            <p className="text-xs text-muted-foreground">For {info.patientName}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hue-sky-soft text-hue-sky">
            <CalendarDays className="size-4" aria-hidden />
          </span>
          <p className="text-sm">{whenLabel(info.startsAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
            <ModeIcon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 text-sm">
            <p>{modeLabel}</p>
            {info.where && info.modality === "IN_PERSON" ? (
              <p className="text-xs text-muted-foreground">
                {info.where.name}
                {info.where.address ? `, ${info.where.address}` : ""}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {error ? (
        <p className="rounded-lg bg-hue-rose-soft px-3 py-2 text-sm text-hue-rose" role="alert">
          {error}
        </p>
      ) : null}

      {state === "confirmed" ? (
        <p className="flex items-center gap-2 rounded-lg bg-hue-mint-soft px-3 py-2 text-sm text-hue-mint" role="status">
          <CircleCheck className="size-4" aria-hidden />
          Your doctor can see that you are coming.
        </p>
      ) : null}

      {state === "cancelled" ? (
        <div className="flex flex-col gap-3">
          <p className="rounded-lg bg-muted px-3 py-2 text-sm" role="status">
            {refund ?? "The time is free again for other patients."}
          </p>
          <Link href={`/book/${info.doctorSlug}`} className="uv-btn-primary h-11 w-fit">
            Book another time
          </Link>
        </div>
      ) : null}

      {state === "idle" ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          {info.canConfirm ? (
            <button type="button" className="uv-btn-primary h-11 flex-1" disabled={busy} onClick={confirm}>
              <CalendarCheck className="size-4" aria-hidden />
              I&apos;ll be there
            </button>
          ) : null}
          {info.canCancel ? (
            <button
              type="button"
              className="uv-btn-ghost h-11 flex-1 border border-border"
              disabled={busy}
              onClick={() => {
                setError(null);
                setState("cancelling");
              }}
            >
              Cancel this visit
            </button>
          ) : null}
        </div>
      ) : null}

      {state === "idle" && !info.canCancel && info.cancelBlockText ? (
        <p className="text-sm text-muted-foreground">{info.cancelBlockText}</p>
      ) : null}

      {state === "confirmed" && info.canCancel ? (
        <button
          type="button"
          className="w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          onClick={() => setState("cancelling")}
        >
          Plans changed? Cancel this visit
        </button>
      ) : null}

      {state === "cancelling" ? (
        <section className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="text-base font-semibold">Cancel this visit</h2>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Reason</span>
            <select className="uv-input h-11" value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Choose a reason</option>
              {reasons.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <p className="rounded-lg bg-hue-amber-soft px-3 py-2 text-sm text-hue-amber">{refundLine(info)}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" className="uv-btn-primary h-11 flex-1" disabled={busy || !reason} onClick={cancel}>
              Cancel visit
            </button>
            <button
              type="button"
              className="uv-btn-ghost h-11 flex-1"
              disabled={busy}
              onClick={() => setState(wasConfirmed ? "confirmed" : "idle")}
            >
              Keep my visit
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
