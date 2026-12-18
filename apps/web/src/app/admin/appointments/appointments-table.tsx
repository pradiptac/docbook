"use client";

import { useMemo } from "react";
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

export function AdminAppointmentsTable({
  rows,
}: {
  rows: AdminAppointmentRow[];
}) {
  const searchParams = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = searchParams.get("status");
  const paymentFilter = searchParams.get("payment");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (paymentFilter && r.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      return (
        r.doctorName.toLowerCase().includes(q) ||
        r.doctorSlug.toLowerCase().includes(q) ||
        r.patientName.toLowerCase().includes(q) ||
        r.patientEmail.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [rows, q, statusFilter, paymentFilter]);

  const total = filtered.length;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: DataTableColumn<AdminAppointmentRow>[] = [
    {
      id: "when",
      header: "When",
      primary: true,
      sortValue: (r) => new Date(r.startsAt).getTime(),
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{fmtDateTime(r.startsAt)}</p>
          <p className="truncate text-xs text-muted-foreground md:hidden">
            {r.doctorName}
          </p>
        </div>
      ),
    },
    {
      id: "doctor",
      header: "Doctor",
      sortValue: (r) => r.doctorName,
      cell: (r) => (
        <span>
          {r.doctorName}{" "}
          <span className="text-muted-foreground">/{r.doctorSlug}</span>
        </span>
      ),
    },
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
    <DataTable
      tableId="admin.appointments"
      columns={columns}
      rows={pageRows}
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
            { value: "PENDING", label: "Pending" },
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
            { value: "UNPAID", label: "Unpaid" },
            { value: "PENDING", label: "Pending" },
            { value: "PAID", label: "Paid" },
            { value: "REFUNDED", label: "Refunded" },
            { value: "FAILED", label: "Failed" },
          ],
        },
      ]}
    />
  );
}
