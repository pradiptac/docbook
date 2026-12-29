"use client";

import { useRef, useState } from "react";
import { Building2, FileUp, Home, Loader2, Phone } from "lucide-react";
import type { LabBookingDto } from "@docbook/business-logic";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { LAB_STATUS_KEYS, LabStatusPill, rupees, slotLabel } from "@/components/labs/lab-ui";
import { DataList } from "@/components/ui/data-list/data-list";

type Board = { lab: { name: string; slug: string }; counts: Record<string, number>; results: LabBookingDto[] };
const FILTERS = ["", "BOOKED", "SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY", "COMPLETED", "CANCELLED"] as const;

function OrderRow({ b, onChange }: { b: LabBookingDto; onChange: (next: LabBookingDto) => void }) {
  const t = useT();
  const { locale } = useLocale();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function call(kind: string, init: RequestInit, path: string) {
    setBusy(kind);
    setError(null);
    const res = await fetch(`/api/v1/clinics/me/lab/bookings/${encodeURIComponent(b.id)}/${path}`, init).catch(() => null);
    const body = (await res?.json().catch(() => null)) as (LabBookingDto & { message?: string }) | null;
    setBusy(null);
    if (!res?.ok || !body?.id) {
      setError(body?.message ?? t("labs.errGeneric"));
      return;
    }
    onChange(body);
  }
  const move = (status: string) =>
    call(status, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) }, "status");

  async function upload(file: File) {
    const fd = new FormData();
    fd.set("file", file);
    await call("report", { method: "POST", body: fd }, "report");
    if (fileRef.current) fileRef.current.value = "";
  }

  const next: { status: string; label: string } | null =
    b.status === "BOOKED"
      ? { status: "SAMPLE_COLLECTED", label: t("labs.actCollected") }
      : b.status === "SAMPLE_COLLECTED"
        ? { status: "PROCESSING", label: t("labs.actProcessing") }
        : b.status === "REPORT_READY"
          ? { status: "COMPLETED", label: t("labs.actComplete") }
          : null;
  const canReport = ["SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY"].includes(b.status);
  const canCancel = ["BOOKED", "SAMPLE_COLLECTED", "PROCESSING"].includes(b.status);

  return (
        <div className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{b.patient.name}</span>
            <LabStatusPill status={b.status} t={t} />
          </div>
          <p className="text-sm">{b.items.map((i) => i.name).join(", ")}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {b.mode === "HOME" ? <Home className="size-3.5" aria-hidden /> : <Building2 className="size-3.5" aria-hidden />}
            {b.mode === "HOME" ? t("labs.modeHome") : t("labs.modeVisit")} · {slotLabel(b.slotStart, locale)} · {rupees(b.totalPaise)}
          </p>
          {b.mode === "HOME" ? <p className="text-xs text-muted-foreground">{[b.addressLine, b.pincode].filter(Boolean).join(", ")}</p> : null}
          {b.patient.phone ? (
            <a href={`tel:${b.patient.phone}`} className="inline-flex w-fit items-center gap-1 text-xs text-brand hover:underline">
              <Phone className="size-3.5" aria-hidden />
              {b.patient.phone}
            </a>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {next ? (
            <button type="button" disabled={busy != null} onClick={() => void move(next.status)} className="uv-btn-primary h-9 px-3 text-sm disabled:opacity-60">
              {busy === next.status ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {next.label}
            </button>
          ) : null}
          {canReport ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                id={`report-${b.id}`}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void upload(f);
                }}
              />
              <label htmlFor={`report-${b.id}`} className={`uv-btn-secondary h-9 cursor-pointer px-3 text-sm ${busy ? "pointer-events-none opacity-60" : ""}`}>
                {busy === "report" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileUp className="size-4" aria-hidden />}
                {b.reportRecordId ? t("labs.actReplaceReport") : t("labs.actUploadReport")}
              </label>
            </>
          ) : null}
          {canCancel && !cancelling ? (
            <button type="button" disabled={busy != null} onClick={() => setCancelling(true)} className="uv-btn-ghost h-9 px-3 text-sm text-destructive">
              {t("labs.cancelOrder")}
            </button>
          ) : null}
        </div>
      </div>
      {cancelling ? (
        <form
          className="flex flex-wrap items-end gap-2 rounded-xl bg-destructive-soft/60 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void call("cancel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reason: reason.trim() || null }) }, "cancel").then(() => setCancelling(false));
          }}
        >
          <label className="flex min-w-[14rem] flex-1 flex-col gap-1 text-sm">
            <span className="text-xs font-medium">{t("labs.cancelReason")}</span>
            <input value={reason} onChange={(e) => setReason(e.target.value.slice(0, 300))} className="uv-input h-9" placeholder={t("labs.cancelReasonHint")} />
          </label>
          <button type="submit" disabled={busy != null} className="uv-btn-danger h-9 px-3 text-sm">
            {t("labs.cancelFullRefund")}
          </button>
          <button type="button" onClick={() => setCancelling(false)} className="uv-btn-secondary h-9 px-3 text-sm">
            {t("labs.keepOrder")}
          </button>
        </form>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
        </div>
  );
}

export function LabBoardClient({ initial }: { initial: Board }) {
    const t = useT();
  const { locale } = useLocale();
  const [board, setBoard] = useState(initial);
  const [filter, setFilter] = useState<string>("");
  const [loading, setLoading] = useState(false);

  async function load(status: string) {
    setFilter(status);
    setLoading(true);
    const res = await fetch(`/api/v1/clinics/me/lab/bookings${status ? `?status=${status}` : ""}`, { cache: "no-store" }).catch(() => null);
    if (res?.ok) setBoard((await res.json()) as Board);
    setLoading(false);
  }

  const total = Object.values(board.counts).reduce((s, n) => s + n, 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t("labs.filterStatus")}>
        {FILTERS.map((f) => (
          <button
            key={f || "all"}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => void load(f)}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm ${filter === f ? "border-brand bg-brand-soft font-semibold text-brand-ink" : "border-border bg-card hover:border-brand/40"}`}
          >
            {f ? t(LAB_STATUS_KEYS[f]!) : t("labs.kindAll")}
            <span className="text-xs tabular-nums text-muted-foreground">{f ? (board.counts[f] ?? 0) : total}</span>
          </button>
        ))}
      </div>
      {loading ? <div className="db-shimmer h-24 rounded-2xl" aria-hidden /> : null}
      {board.results.length ? (
        <DataList
          listId="clinic-lab-bookings"
          label={t("labs.portalTitle")}
          cardsClassName="flex flex-col gap-2.5"
          columns={[
            { id: "patient", header: t("table.colPatient") },
            { id: "phone", header: t("tourism.fPhone") },
            { id: "tests", header: t("labs.testsHeading") },
            { id: "mode", header: t("labs.fKind") },
            { id: "slot", header: t("engage.vWhen") },
            { id: "address", header: t("labs.collectionAddress") },
            { id: "total", header: t("labs.total") + " (₹)", align: "right" },
            { id: "status", header: t("table.colStatus") },
          ]}
          rows={board.results.map((b) => ({
            id: b.id,
            cells: {
              patient: { v: b.patient.name },
              phone: { v: b.patient.phone },
              tests: { v: b.items.map((i) => i.name).join(", ") },
              mode: { v: b.mode === "HOME" ? t("labs.modeHome") : t("labs.modeVisit") },
              slot: { v: slotLabel(b.slotStart, locale), sort: b.slotStart },
              address: { v: b.mode === "HOME" ? [b.addressLine, b.pincode].filter(Boolean).join(", ") : null },
              total: { v: b.totalPaise / 100, node: rupees(b.totalPaise) },
              status: { v: t(LAB_STATUS_KEYS[b.status] ?? "labs.stBooked"), node: <LabStatusPill status={b.status} t={t} /> },
            },
            card: (
              <OrderRow
                b={b}
                onChange={(nb) =>
                  setBoard((prev) => {
                    const old = prev.results.find((x) => x.id === nb.id)?.status;
                    const counts = { ...prev.counts };
                    if (old && old !== nb.status) {
                      counts[old] = Math.max(0, (counts[old] ?? 1) - 1);
                      counts[nb.status] = (counts[nb.status] ?? 0) + 1;
                    }
                    return { ...prev, counts, results: prev.results.map((x) => (x.id === nb.id ? nb : x)) };
                  })
                }
              />
            ),
          }))}
        />
      ) : (
        <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">{t("labs.portalEmpty")}</p>
      )}
    </div>
  );
}
