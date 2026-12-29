"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { PatientConfirmedBadge } from "@/components/appointments/patient-confirmed-badge";
import type { QueueRow } from "./queue-board";
import { ProviderVisitActions } from "@/components/visits/provider-visit-actions";

const ACTIONS: Record<string, { action: string; label: string }[]> = {
  CONFIRMED: [
    { action: "check_in", label: "Check in" },
    { action: "complete", label: "Complete" },
    { action: "no_show", label: "No-show" },
  ],
  CHECKED_IN: [
    { action: "start_consult", label: "Start consult" },
    { action: "complete", label: "Complete" },
    { action: "no_show", label: "No-show" },
  ],
  IN_CONSULTATION: [{ action: "complete", label: "Complete" }],
};

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function QueueTable({
  rows,
  mode,
  onAction,
  onJoinVideo,
  pending,
  today,
  onChanged,
}: {
  rows: QueueRow[];
  mode: "clinic" | "doctor";
  onAction: (id: string, action: string) => Promise<void>;
  onJoinVideo: (id: string) => Promise<void>;
  pending: boolean;
  today?: string;
  onChanged?: (message: string) => void;
}) {
  const searchParams = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = searchParams.get("status");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.patient.name.toLowerCase().includes(q) ||
        r.patient.email.toLowerCase().includes(q) ||
        (r.doctor.displayName?.toLowerCase().includes(q) ?? false) ||
        String(r.tokenNumber ?? "").includes(q)
      );
    });
  }, [rows, q, statusFilter]);

  const total = filtered.length;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: DataTableColumn<QueueRow>[] = [
    {
      id: "token",
      header: "Token",
      sortValue: (r) => r.tokenNumber ?? 0,
      cell: (r) => (r.tokenNumber != null ? `#${r.tokenNumber}` : "—"),
    },
    {
      id: "patient",
      header: "Patient",
      primary: true,
      sortValue: (r) => r.patient.name,
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.patient.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {formatIst(r.startsAt)}
            {r.source === "WALK_IN" ? " · Walk-in" : ""}
            {r.modality === "TELEMEDICINE" ? " · Video" : ""}
            {r.modality === "HOME_VISIT" ? " · Home visit" : ""}
          </p>
        </div>
      ),
    },
    {
      id: "doctor",
      header: mode === "clinic" ? "Doctor" : "Location",
      sortValue: (r) =>
        mode === "clinic"
          ? (r.doctor.displayName ?? "")
          : (r.practiceLocation?.name ?? ""),
      cell: (r) =>
        mode === "clinic"
          ? (r.doctor.displayName ?? r.doctor.slug)
          : (r.practiceLocation?.name ??
            r.clinicBranch?.name ??
            "—"),
      hiddenByDefault: false,
    },
    {
      id: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => (
        <span className="inline-flex flex-wrap gap-1.5">
          <StatusBadge status={r.status} />
          <PatientConfirmedBadge confirmedAt={r.patientConfirmedAt} status={r.status} />
        </span>
      ),
    },
  ];

  return (
    <DataTable
      tableId={`queue.${mode}`}
      columns={columns}
      rows={pageRows}
      exportRows={filtered}
      total={total}
      page={page}
      pageSize={pageSize}
      rowKey={(r) => r.id}
      searchPlaceholder="Search patient, token, or doctor"
      emptyTitle="No visits for this day"
      filteredEmptyTitle="No visits match"
      enableExport
      filters={[
        {
          id: "status",
          label: "Status",
          options: [
            { value: "CONFIRMED", label: "Confirmed" },
            { value: "CHECKED_IN", label: "Checked in" },
            { value: "IN_CONSULTATION", label: "In consultation" },
            { value: "COMPLETED", label: "Completed" },
            { value: "NO_SHOW", label: "No-show" },
          ],
        },
      ]}
      rowActions={(r) => {
        const actions = ACTIONS[r.status] ?? [];
        return (
          <div className="flex flex-wrap justify-end gap-1">
            {r.modality === "TELEMEDICINE" &&
            ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(
              r.status,
            ) ? (
              <button
                type="button"
                className="uv-btn-primary h-8 px-2 text-xs"
                disabled={pending}
                onClick={() => void onJoinVideo(r.id)}
              >
                Video
              </button>
            ) : null}
            {actions.map((a) => (
              <button
                key={a.action}
                type="button"
                className="uv-btn-secondary h-8 px-2 text-xs"
                disabled={pending}
                onClick={() => void onAction(r.id, a.action)}
              >
                {a.label}
              </button>
            ))}
            {today && onChanged ? (
              <ProviderVisitActions
                appointmentId={r.id}
                patientName={r.patient.name}
                startsAt={r.startsAt}
                status={r.status}
                today={today}
                onDone={onChanged}
                size="xs"
              />
            ) : null}
          </div>
        );
      }}
    />
  );
}
