"use client";

import { useState } from "react";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CalendarClock,
  CalendarPlus, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { SlotPicker } from "@/components/visits/slot-picker";
import { formatIstDateTime } from "@/lib/format-ist";

/** Mirrors `PatientChangeOptions` from the business layer (serialised). */
export type ChangeOptions = {
  canCancel: boolean;
  canReschedule: boolean;
  cancelBlock: "state" | "policy" | "cutoff" | "limit" | null;
  rescheduleBlock: "state" | "policy" | "cutoff" | "limit" | null;
  refundPercent: number;
  refundPaise: number;
  paidPaise: number;
  fullRefundUntil: string | null;
  changesCloseAt: string;
  freeChange: boolean;
};

const rupees = (p: number) => Math.round(p / 100).toLocaleString("en-IN");

export function AppointmentActions({
  appointmentId,
  status,
  modality,
  doctorName,
  startsAt,
  today,
  over = false,
  options,
}: {
  appointmentId: string;
  status: string;
  modality?: string;
  doctorName: string;
  startsAt: string;
  today: string;
  /** The visit time has passed. */
  over?: boolean;
  options: ChangeOptions | null;
}) {
  const router = useRouter();
  const t = useT();
  const { locale: uiLocale } = useLocale();
  const locale = uiLocale === "en" ? "en-IN" : uiLocale;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const dialogRef = useDialogKeys(open !== null, close);

  const when = (iso: string) => formatIstDateTime(iso);

  function close() {
    setOpen(null);
    setSlot(null);
    setReason("");
    setError(null);
  }

  async function submit() {
    if (!open) return;
    setPending(true);
    setError(null);
    const move = open === "move";
    const res = await fetch(
      `/api/v1/appointments/${encodeURIComponent(appointmentId)}/${move ? "move" : "cancel"}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          move ? { startsAt: slot } : { reason: reason.trim() || undefined },
        ),
      },
    ).catch(() => null);
    const json = (await res?.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    setPending(false);
    if (!res?.ok) {
      setError((json?.message as string) ?? t("engage.vcFailed"));
      return;
    }
    const refunded =
      (json?.refund as { refundedPaise?: number } | undefined)?.refundedPaise ??
      0;
    const msg = move
      ? t("engage.vcMoved", { when: when(slot!) })
      : [
          t("engage.vcCancelled"),
          refunded
            ? t("engage.vcRefundStarted", { amount: rupees(refunded) })
            : "",
        ]
          .filter(Boolean)
          .join(" ");
    close();
    setDone(msg);
    router.refresh();
  }

  async function joinVideo() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/appointments/${encodeURIComponent(appointmentId)}/video/join`,
        { method: "POST" },
      );
      const body = (await res.json().catch(() => null)) as {
        videoJoinUrl?: string;
        message?: string;
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "Could not join video.");
        return;
      }
      if (body?.videoJoinUrl) {
        window.location.href = body.videoJoinUrl;
        return;
      }
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  const canJoinVideo =
    modality === "TELEMEDICINE" &&
    (status === "CONFIRMED" ||
      status === "CHECKED_IN" ||
      status === "IN_CONSULTATION");

  const o = options;
  const block =
    o && !o.canCancel && !o.canReschedule
      ? (o.cancelBlock ?? o.rescheduleBlock)
      : null;
  let policyLine: string | null = null;
  if (o?.freeChange) policyLine = t("engage.vcFreeChange");
  else if (o && o.canCancel && o.paidPaise > 0) {
    policyLine = o.fullRefundUntil
      ? t("engage.vcFreeUntil", { when: when(o.fullRefundUntil) })
      : o.refundPercent > 0
        ? t("engage.vcLateRefund", { percent: o.refundPercent })
        : t("engage.vcNoRefund");
  }

  if (done && !canJoinVideo && !o?.canCancel && !o?.canReschedule) {
    return (
      <p
        className="db-pop-in flex items-start gap-2 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand"
        role="status"
      >
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> {done}
      </p>
    );
  }
  if (!canJoinVideo && !o) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {canJoinVideo ? (
          <button
            type="button"
            className="uv-btn-primary h-9 text-sm"
            disabled={pending}
            onClick={() => void joinVideo()}
          >
            {pending ? "Opening…" : "Join video"}
          </button>
        ) : null}
        {o?.canReschedule ? (
          <button
            type="button"
            className="uv-btn-secondary h-9 gap-1.5 text-sm"
            onClick={() => setOpen("move")}
          >
            <CalendarClock className="size-4" aria-hidden />{" "}
            {t("engage.vcReschedule")}
          </button>
        ) : null}
        {!over && ["CONFIRMED", "PENDING_CONFIRMATION", "CHECKED_IN"].includes(status) ? (
          <a
            href={`/api/v1/me/visits/${appointmentId}/calendar`}
            download
            className="uv-btn-secondary h-9 gap-1.5 text-sm"
          >
            <CalendarPlus className="size-4 text-hue-sky" aria-hidden /> Add to
            calendar
          </a>
        ) : null}
        {o?.canCancel ? (
          <button
            type="button"
            className="uv-btn-ghost h-9 gap-1.5 text-sm text-muted-foreground"
            onClick={() => setOpen("cancel")}
          >
            <XCircle className="size-4" aria-hidden /> {t("engage.vcCancel")}
          </button>
        ) : null}
      </div>
      {policyLine ? (
        <p className="text-xs text-muted-foreground">{policyLine}</p>
      ) : null}
      {block && block !== "state" ? (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {block === "cutoff"
            ? t("engage.vcBlockCutoff", { when: when(o!.changesCloseAt) })
            : block === "limit"
              ? t("engage.vcBlockLimit")
              : t("engage.vcBlockPolicy")}
        </p>
      ) : o && !o.canReschedule && o.rescheduleBlock === "limit" ? (
        <p className="text-xs text-muted-foreground">
          {t("engage.vcBlockLimit")}
        </p>
      ) : null}
      {done ? (
        <p
          className="db-pop-in flex items-start gap-2 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand"
          role="status"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> {done}
        </p>
      ) : null}
      {error && !open ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : null}

      {open
        ? createPortal(
            <div
              ref={dialogRef}
              className="fixed inset-0 z-[70] grid place-items-end bg-black/30 sm:place-items-center sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-label={
                open === "move"
                  ? t("engage.vcReschedule")
                  : t("engage.vcCancel")
              }
            >
              <form
                className="db-pop-in flex max-h-[92vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-2xl bg-background p-5 shadow-xl sm:rounded-2xl"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-lg font-semibold">
                      {open === "move"
                        ? t("engage.vcPickTime")
                        : t("engage.vcCancel")}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {doctorName} · {when(startsAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    className="uv-btn-ghost h-8 w-8 p-0"
                    aria-label={t("engage.vcClose")}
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
                    locale={locale}
                    labels={{
                      loading: t("engage.vcLoading"),
                      none: t("engage.vcNone"),
                      error: t("engage.vcLoadError"),
                      morning: t("engage.vcMorning"),
                      afternoon: t("engage.vcAfternoon"),
                      evening: t("engage.vcEvening"),
                    }}
                  />
                ) : (
                  <>
                    <p className="text-sm">
                      {t("engage.vcCancelAsk", {
                        doctor: doctorName,
                        when: when(startsAt),
                      })}
                    </p>
                    <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm">
                      {!o || o.paidPaise <= 0
                        ? t("engage.vcNothingPaid")
                        : o.refundPaise > 0
                          ? t("engage.vcRefundAmount", {
                              amount: rupees(o.refundPaise),
                              percent: o.refundPercent,
                            })
                          : t("engage.vcNoRefund")}
                    </p>
                    <label className="flex flex-col gap-1 text-sm">
                      <span className="text-muted-foreground">
                        {t("engage.vcReason")}
                      </span>
                      <input
                        className="uv-input h-10"
                        maxLength={200}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </label>
                  </>
                )}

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
                    {t("engage.vcKeep")}
                  </button>
                  <button
                    type="submit"
                    disabled={pending || (open === "move" && !slot)}
                    className={`h-10 px-4 text-sm disabled:opacity-50 ${open === "cancel" ? "uv-btn-secondary text-destructive" : "uv-btn-primary"}`}
                  >
                    {pending
                      ? t("engage.vcSaving")
                      : open === "move"
                        ? slot
                          ? t("engage.vcMoveTo", { when: when(slot) })
                          : t("engage.vcPickTime")
                        : t("engage.vcCancel")}
                  </button>
                </div>
              </form>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
