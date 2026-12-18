"use client";

import { useMemo, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDateTime, getStatusMeta } from "@/lib/status";

type Row = {
  id: string;
  email: string;
  subject: string;
  body: string;
  status: string;
  adminNote: string | null;
  createdAt: string;
};

export function TicketsTable({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = searchParams.get("status");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(() => {
    return initial.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.subject.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q)
      );
    });
  }, [initial, q, statusFilter]);

  const total = filtered.length;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function setStatus(id: string, status: string) {
    const res = await fetch(
      `/api/v1/admin/support-tickets/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );
    if (!res.ok) return;
    startTransition(() => router.refresh());
  }

  const columns: DataTableColumn<Row>[] = [
    {
      id: "subject",
      header: "Subject",
      primary: true,
      sortValue: (r) => r.subject,
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.subject}</p>
          <p className="truncate text-xs text-muted-foreground">{r.email}</p>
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
      id: "created",
      header: "Created",
      sortValue: (r) => new Date(r.createdAt).getTime(),
      cell: (r) => fmtDateTime(r.createdAt),
    },
    {
      id: "body",
      header: "Message",
      cell: (r) => (
        <span className="line-clamp-2 text-muted-foreground">{r.body}</span>
      ),
      hiddenByDefault: true,
    },
  ];

  return (
    <DataTable
      tableId="admin.tickets"
      columns={columns}
      rows={pageRows}
      total={total}
      page={page}
      pageSize={pageSize}
      rowKey={(r) => r.id}
      searchPlaceholder="Search subject, email, or message"
      emptyTitle="No support tickets yet"
      filteredEmptyTitle="No tickets match"
      enableExport
      filters={[
        {
          id: "status",
          label: "Status",
          options: [
            { value: "OPEN", label: "Open" },
            { value: "IN_PROGRESS", label: "In progress" },
            { value: "RESOLVED", label: "Resolved" },
            { value: "CLOSED", label: "Closed" },
          ],
        },
      ]}
      rowActions={(r) => (
        <div className="flex flex-wrap justify-end gap-1">
          {(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const).map((s) => (
            <button
              key={s}
              type="button"
              className="uv-btn-secondary h-8 px-2 text-xs"
              disabled={pending || r.status === s}
              onClick={() => void setStatus(r.id, s)}
            >
              {getStatusMeta(s).label}
            </button>
          ))}
        </div>
      )}
    />
  );
}
