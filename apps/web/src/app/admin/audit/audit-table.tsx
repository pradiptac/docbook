"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { Badge } from "@/components/ui/badge";
import { fmtDateTime, humanizeEnum } from "@/lib/status";

export type AuditRow = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  createdAt: string;
};

export function AuditTable({ initial }: { initial: AuditRow[] }) {
  const searchParams = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const entityFilter = searchParams.get("entity");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const entityTypes = useMemo(
    () => [...new Set(initial.map((r) => r.entityType))].sort(),
    [initial],
  );

  const filtered = useMemo(
    () =>
      initial.filter((r) => {
        if (entityFilter && r.entityType !== entityFilter) return false;
        if (!q) return true;
        return [r.action, r.entityType, r.entityId, r.actorName, r.actorEmail].some((v) =>
          (v ?? "").toLowerCase().includes(q),
        );
      }),
    [initial, q, entityFilter],
  );

  const columns: DataTableColumn<AuditRow>[] = [
    {
      id: "action",
      header: "Action",
      primary: true,
      sortValue: (r) => r.action,
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{humanizeEnum(r.action)}</p>
          <p className="truncate font-mono text-xs text-muted-foreground">{r.action}</p>
        </div>
      ),
    },
    {
      id: "entity",
      header: "Record",
      sortValue: (r) => r.entityType,
      cell: (r) => (
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <Badge tone="muted">{humanizeEnum(r.entityType)}</Badge>
          {r.entityId ? (
            <span className="max-w-[14rem] truncate font-mono text-xs text-muted-foreground">
              {r.entityId}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      id: "actor",
      header: "By",
      sortValue: (r) => r.actorName ?? "",
      cell: (r) =>
        r.actorName ? (
          <div className="min-w-0">
            <p className="truncate">{r.actorName}</p>
            <p className="truncate text-xs text-muted-foreground">{r.actorEmail}</p>
          </div>
        ) : (
          <Badge tone="neutral">System</Badge>
        ),
    },
    {
      id: "created",
      header: "When",
      sortValue: (r) => new Date(r.createdAt).getTime(),
      cell: (r) => fmtDateTime(r.createdAt),
    },
  ];

  return (
    <DataTable
      tableId="admin.audit"
      columns={columns}
      rows={filtered.slice((page - 1) * pageSize, page * pageSize)}
      exportRows={filtered}
      total={filtered.length}
      page={page}
      pageSize={pageSize}
      rowKey={(r) => r.id}
      searchPlaceholder="Search action, record or person"
      emptyTitle="No audit entries yet"
      emptyBody="Sensitive actions are recorded here as they happen."
      filteredEmptyTitle="No entries match"
      enableExport
      filters={[
        {
          id: "entity",
          label: "Record type",
          options: entityTypes.map((e) => ({ value: e, label: humanizeEnum(e) })),
        },
      ]}
    />
  );
}
