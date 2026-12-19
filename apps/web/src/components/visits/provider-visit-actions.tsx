"use client";

import { useState } from "react";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";
import { createPortal } from "react-dom";
import { CalendarClock, X, XCircle } from "lucide-react";
import { SlotPicker } from "./slot-picker";

const REASONS = [
  { value: "doctor_unavailable", label: "Doctor unavailable" },
  { value: "emergency", label: "Medical emergency" },
  { value: "clinic_closed", label: "Clinic closed" },
  { value: "patient_asked", label: "Patient asked to cancel" },
  { value: "other", label: "Other" },
];

const SLOT_LABELS = {
  loading: "Finding free times…",
  none: "No free times this day. Try another date.",
  error: "Could not load times. Try again.",
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
};

function when(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

/**
 * Doctor / clinic controls for one upcoming visit: move it to another free
 * slot or cancel it. The patient is told straight away and any payment is
 * refunded in full.
 */
export function ProviderVisitActions({
  appointmentId,
  patientName,
  startsAt,
  status,
  today,
  onDone,
  size = "sm",
}: {
  appointmentId: string;
  patientName: string;
  startsAt: string;
  status: string;
  today: string;
  onDone: (message: string) => void;
  size?: "sm" | "xs";
}) {
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [reasonCode, setReasonCode] = useState("doctor_unavailable");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useDialogKeys(open !== null, close);

  const canMove = status === "CONFIRMED" || status === "PENDING_CONFIRMATION";
  const canCancel = canMove || status === "CHECKED_IN";
  if (!canCancel) return null;

  function close() {
    setOpen(null);
    setSlot(null);
    setNote("");
    setError(null);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    const move = open === "move";
    const res = await fetch(
      `/api/v1/appointments/${encodeURIComponent(appointmentId)}/${move ? "move" : "cancel"}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          move
            ? { startsAt: slot, reason: note.trim() || null }
            : { reasonCode, reason: note.trim() || undefined },
        ),
      },
    ).catch(() => null);
    const json = (await res?.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    setBusy(false);
    if (!res?.ok) {
      setError((json?.message as string) ?? "Could not save. Try again.");
      return;
    }
    const refund = json?.refund as
      { refundedPaise?: number; failed?: boolean } | undefined;
    const paise = refund?.refundedPaise ?? 0;
    close();
    onDone(
      move
        ? `Moved ${patientName} to ${when(slot!)}. They have been told.`
        : `Cancelled. ${patientName} has been told${paise ? ` and ₹${Math.round(paise / 100)} is being refunded` : ""}.${
            refund?.failed
              ? " The refund needs a manual check in Payments."
              : ""
          }`,
    );
  }

  const btn = size === "xs" ? "h-8 px-2 text-xs" : "h-8 px-3 text-xs";
  return (
    <>
      {canMove ? (
        <button
          type="button"
          className={`uv-btn-ghost ${btn} gap-1`}
          onClick={() => setOpen("move")}
        >
          <CalendarClock className="size-3.5" aria-hidden /> Reschedule
        </button>
      ) : null}
      <button
        type="button"
        className={`uv-btn-ghost ${btn} gap-1 text-muted-foreground hover:text-destructive`}
        onClick={() => setOpen("cancel")}
      >
        <XCircle className="size-3.5" aria-hidden /> Cancel
      </button>

      {open
        ? createPortal(
            <div
              ref={dialogRef}
              className="fixed inset-0 z-[70] grid place-items-center bg-black/30 p-4"
              role="dialog"
              aria-modal="true"
              aria-label={open === "move" ? "Reschedule visit" : "Cancel visit"}
            >
              <form
                className="db-pop-in flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl bg-background p-5 shadow-xl"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-lg font-semibold">
                      {open === "move" ? "Reschedule visit" : "Cancel visit"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {patientName} · {when(startsAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    className="uv-btn-ghost h-8 w-8 p-0"
                    aria-label="Close"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>

                {open === "move" ? (
                  <SlotPicker
                    appointmentId={appointmentId}
                    today={today}
                    value={slot}
                    onChange={setSlot}
                    labels={SLOT_LABELS}
                  />
                ) : (
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="font-medium">Reason</span>
                    <select
                      className="uv-input h-10"
                      value={reasonCode}
                      onChange={(e) => setReasonCode(e.target.value)}
                    >
                      {REASONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">
                    Note to the patient{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </span>
                  <textarea
                    className="uv-input min-h-16 py-2"
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      open === "move"
                        ? "Doctor called away for surgery"
                        : "Sorry, the doctor is unwell today"
                    }
                  />
                </label>

                <p className="rounded-xl bg-brand-soft px-3 py-2 text-xs text-foreground/80">
                  {open === "move"
                    ? "The patient gets an app, email and WhatsApp notice. If the new time doesn't suit them, they can pick another or cancel for a full refund."
                    : "The patient is told straight away. Anything they paid online is refunded in full, and the slot opens for the waitlist."}
                </p>

                {error ? (
                  <p className="text-sm text-destructive" role="alert">
                    {error}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={close}
                    className="uv-btn-secondary h-10 px-4 text-sm"
                  >
                    Keep visit
                  </button>
                  <button
                    type="submit"
                    disabled={busy || (open === "move" && !slot)}
                    className={`h-10 px-4 text-sm disabled:opacity-50 ${open === "cancel" ? "uv-btn-secondary border-destructive/40 text-destructive" : "uv-btn-primary"}`}
                  >
                    {busy
                      ? "Saving…"
                      : open === "move"
                        ? slot
                          ? `Move to ${when(slot)}`
                          : "Pick a time"
                        : "Cancel visit"}
                  </button>
                </div>
              </form>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
