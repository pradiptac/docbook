"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDateTime } from "@/lib/status";
import { VerificationDecisionButtons } from "./decision-buttons";

export type VerificationRow = {
  id: string;
  kind: "doctors" | "clinics";
  name: string;
  slug: string;
  email: string | null;
  status: string;
  submittedAt: string | Date | null;
  meta: string;
};

export function VerificationsTable({ rows }: { rows: VerificationRow[] }) {
  const searchParams = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const kindFilter = searchParams.get("kind");
  const statusFilter = searchParams.get("status");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (kindFilter && r.kind !== kindFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        (r.email?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [rows, q, kindFilter, statusFilter]);

  const total = filtered.length;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: DataTableColumn<VerificationRow>[] = [
    {
      id: "name",
      header: "Name",
      primary: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {r.email ?? "—"} · /{r.slug}
          </p>
        </div>
      ),
    },
    {
      id: "kind",
      header: "Type",
      sortValue: (r) => r.kind,
      cell: (r) => (r.kind === "doctors" ? "Doctor" : "Clinic"),
    },
    {
      id: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      id: "submitted",
      header: "Submitted",
      sortValue: (r) =>
        r.submittedAt
          ? new Date(r.submittedAt).getTime()
          : 0,
      cell: (r) =>
        r.submittedAt ? fmtDateTime(r.submittedAt) : "—",
    },
    {
      id: "meta",
      header: "Details",
      cell: (r) => (
        <span className="text-muted-foreground">{r.meta}</span>
      ),
      hiddenByDefault: true,
    },
  ];

  return (
    <DataTable
      tableId="admin.verifications"
      columns={columns}
      rows={pageRows}
      total={total}
      page={page}
      pageSize={pageSize}
      rowKey={(r) => `${r.kind}:${r.id}`}
      searchPlaceholder="Search name, email, or slug"
      emptyTitle="Verification queue is empty"
      filteredEmptyTitle="No matches in the queue"
      enableExport
      filters={[
        {
          id: "kind",
          label: "Type",
          options: [
            { value: "doctors", label: "Doctors" },
            { value: "clinics", label: "Clinics" },
          ],
        },
        {
          id: "status",
          label: "Status",
          options: [
            { value: "PENDING", label: "Pending" },
            { value: "UNDER_REVIEW", label: "Under review" },
            { value: "APPROVED", label: "Approved" },
            { value: "REJECTED", label: "Rejected" },
            { value: "SUSPENDED", label: "Suspended" },
          ],
        },
      ]}
      rowActions={(r) => (
        <div className="max-w-xs">
          <VerificationDecisionButtons
            kind={r.kind}
            id={r.id}
            status={r.status}
          />
        </div>
      )}
    />
  );
}
