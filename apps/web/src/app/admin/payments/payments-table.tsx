"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { fmtDateTime, getStatusMeta, humanizeEnum } from "@/lib/status";

export type PaymentRow = {
  id: string;
  purpose: string;
  status: string;
  amountPaise: number;
  provider: string;
  providerOrderId: string | null;
  refundCount: number;
  createdAt: string;
};

const STATUSES = [
  "CREATED",
  "PENDING",
  "PAID",
  "FAILED",
  "REFUND_PENDING",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
  "CANCELLED",
] as const;

const rupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function PaymentsTable({ initial }: { initial: PaymentRow[] }) {
  const searchParams = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = searchParams.get("status");
  const purposeFilter = searchParams.get("purpose");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(
    () =>
      initial.filter((r) => {
        if (statusFilter && r.status !== statusFilter) return false;
        if (purposeFilter && r.purpose !== purposeFilter) return false;
        if (!q) return true;
        return (
          r.id.toLowerCase().includes(q) ||
          (r.providerOrderId ?? "").toLowerCase().includes(q) ||
          r.provider.toLowerCase().includes(q)
        );
      }),
    [initial, q, statusFilter, purposeFilter],
  );

  const columns: DataTableColumn<PaymentRow>[] = [
    {
      id: "amount",
      exportValue: (r) => r.amountPaise / 100,
      header: "Amount",
      primary: true,
      sortValue: (r) => r.amountPaise,
      cell: (r) => (
        <div className="min-w-0">
          <p className="font-medium tabular-nums">{rupees(r.amountPaise)}</p>
          <p className="text-xs text-muted-foreground">{humanizeEnum(r.purpose)}</p>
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
      id: "provider",
      header: "Provider",
      sortValue: (r) => r.provider,
      cell: (r) => (
        <div className="min-w-0">
          <p>{humanizeEnum(r.provider)}</p>
          {r.providerOrderId ? (
            <p className="truncate font-mono text-xs text-muted-foreground">
              {r.providerOrderId}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      id: "refunds",
      header: "Refunds",
      align: "right",
      sortValue: (r) => r.refundCount,
      cell: (r) =>
        r.refundCount ? (
          <Badge tone="info">{r.refundCount}</Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "created",
      header: "Created",
      sortValue: (r) => new Date(r.createdAt).getTime(),
      cell: (r) => fmtDateTime(r.createdAt),
    },
  ];

  return (
    <DataTable
      tableId="admin.payments"
      columns={columns}
      rows={filtered.slice((page - 1) * pageSize, page * pageSize)}
      exportRows={filtered}
      total={filtered.length}
      page={page}
      pageSize={pageSize}
      rowKey={(r) => r.id}
      searchPlaceholder="Search payment id, order id or provider"
      emptyTitle="No payments yet"
      emptyBody="Payments appear here once patients or doctors check out."
      filteredEmptyTitle="No payments match"
      enableExport
      filters={[
        {
          id: "status",
          label: "Status",
          options: STATUSES.map((s) => ({ value: s, label: getStatusMeta(s).label })),
        },
        {
          id: "purpose",
          label: "Purpose",
          options: [
            { value: "APPOINTMENT", label: "Appointment" },
            { value: "SUBSCRIPTION", label: "Subscription" },
          ],
        },
      ]}
    />
  );
}
