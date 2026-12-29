"use client";

import { formatDateTime } from "@/lib/format-ist";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDateTime, getStatusMeta } from "@/lib/status";

export type AdminAppointmentRow = {
  id: string;
  status: string;
  paymentStatus: string;
  startsAt: string | Date;
  doctorName: string;
  doctorSlug: string;
  patientName: string;
  patientEmail: string;
};

export type AppointmentViewCounts = {
  upcoming: number;
  completed: number;
  cancelled: number;
  noshow: number;
};

const VIEW_TABS: {
  id: "" | "upcoming" | "completed" | "cancelled" | "noshow";
  label: string;
  countKey?: keyof AppointmentViewCounts;
}[] = [
  { id: "", label: "All" },
  { id: "upcoming", label: "Upcoming", countKey: "upcoming" },
  { id: "completed", label: "Completed", countKey: "completed" },
  { id: "cancelled", label: "Cancelled", countKey: "cancelled" },
  { id: "noshow", label: "No-show", countKey: "noshow" },
];

export function AdminAppointmentsTable({
  rows,
  exportAll,
  total,
  page,
  pageSize,
  doctorId,
  viewCounts,
}: {
  rows: AdminAppointmentRow[];
  /** Every matching row, not only this page. */
  exportAll: () => Promise<AdminAppointmentRow[]>;
  total: number;
  page: number;
  pageSize: number;
  doctorId?: string;
  viewCounts: AppointmentViewCounts;
}) {
  const searchParams = useSearchParams();
  const activeView = searchParams.get("view") ?? "";

  function hrefForView(view: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (view) params.set("view", view);
    else params.delete("view");
    params.set("page", "1");
    const qs = params.toString();
    return qs ? `/admin/appointments?${qs}` : "/admin/appointments";
  }

  const columns: DataTableColumn<AdminAppointmentRow>[] = [
    {
      id: "when",
      exportValue: (r) => formatDateTime(r.startsAt),
      header: "When",
      primary: true,
      sortValue: (r) => new Date(r.startsAt).getTime(),
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{fmtDateTime(r.startsAt)}</p>
          {!doctorId ? (
            <p className="truncate text-xs text-muted-foreground md:hidden">
              {r.doctorName}
            </p>
          ) : null}
        </div>
      ),
    },
    ...(doctorId
      ? []
      : [
          {
            id: "doctor",
            header: "Doctor",
            sortValue: (r: AdminAppointmentRow) => r.doctorName,
            cell: (r: AdminAppointmentRow) => (
              <span>
                {r.doctorName}{" "}
                <span className="text-muted-foreground">/{r.doctorSlug}</span>
              </span>
            ),
          } satisfies DataTableColumn<AdminAppointmentRow>,
        ]),
    {
      id: "patient",
      header: "Patient",
      sortValue: (r) => r.patientName,
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate">{r.patientName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {r.patientEmail}
          </p>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      id: "payment",
      header: "Payment",
      sortValue: (r) => r.paymentStatus,
      cell: (r) => (
        <StatusBadge
          status={r.paymentStatus}
          label={getStatusMeta(r.paymentStatus).label}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div
        role="tablist"
        aria-label="Appointment views"
        className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border"
      >
        {VIEW_TABS.map((tab) => {
          const selected = activeView === tab.id;
          const count =
            tab.countKey != null ? viewCounts[tab.countKey] : total;
          return (
            <Link
              key={tab.id || "all"}
              role="tab"
              aria-selected={selected}
              href={hrefForView(tab.id)}
              className={`shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors ${
                selected
                  ? "border-[var(--db-brand)] font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
              {tab.countKey != null ? (
                <span
                  className={`ml-2 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                    selected
                      ? "bg-[var(--db-brand-soft)] text-[var(--db-brand-ink)]"
                      : "bg-foreground/[.06] text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      <div role="tabpanel" id="admin-appointments-panel">
        <DataTable
          tableId="admin.appointments"
          columns={columns}
          rows={rows}
          exportRows={exportAll}
          total={total}
          page={page}
          pageSize={pageSize}
          rowKey={(r) => r.id}
          searchPlaceholder="Search doctor, patient, or id"
          emptyTitle="No appointments yet"
          filteredEmptyTitle="No appointments match"
          enableExport
          filters={[
            {
              id: "status",
              label: "Status",
              options: [
                { value: "PENDING_CONFIRMATION", label: "Pending" },
                { value: "CONFIRMED", label: "Confirmed" },
                { value: "CHECKED_IN", label: "Checked in" },
                { value: "IN_CONSULTATION", label: "In consultation" },
                { value: "COMPLETED", label: "Completed" },
                { value: "CANCELLED", label: "Cancelled" },
                { value: "NO_SHOW", label: "No-show" },
              ],
            },
            {
              id: "payment",
              label: "Payment",
              options: [
                { value: "NOT_REQUIRED", label: "Not required" },
                { value: "PENDING", label: "Pending" },
                { value: "PAID", label: "Paid" },
                { value: "REFUNDED", label: "Refunded" },
                { value: "FAILED", label: "Failed" },
              ],
            },
          ]}
        />
      </div>
    </div>
  );
}
