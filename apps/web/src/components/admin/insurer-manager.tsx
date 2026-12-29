"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { Menu } from "@base-ui/react/menu";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

export type InsurerAdminRow = {
  id: string;
  name: string;
  slug: string;
  kind: "insurer" | "tpa" | "government";
  isActive: boolean;
  sortOrder: number;
};

const KIND_LABEL: Record<InsurerAdminRow["kind"], string> = {
  insurer: "Insurer",
  tpa: "TPA",
  government: "Government scheme",
};

const KIND_HUE = { insurer: "sky", tpa: "lavender", government: "mint" } as const;

async function readError(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  return body?.message ?? fallback;
}

/** Admin → Settings → Master data → Insurers and TPAs. */
export function InsurerManager({ initial }: { initial: InsurerAdminRow[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<InsurerAdminRow["kind"]>("insurer");
  const [error, setError] = useState<string | null>(null);

  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = searchParams.get("status");
  const kindFilter = searchParams.get("kind");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(
    () =>
      initial.filter((row) => {
        if (statusFilter === "active" && !row.isActive) return false;
        if (statusFilter === "inactive" && row.isActive) return false;
        if (kindFilter && row.kind !== kindFilter) return false;
        return !q || row.name.toLowerCase().includes(q) || row.slug.includes(q);
      }),
    [initial, q, statusFilter, kindFilter],
  );
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function call(url: string, init: RequestInit, fallback: string) {
    setError(null);
    const res = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
    if (!res.ok) {
      setError(await readError(res, fallback));
      return false;
    }
    startTransition(() => router.refresh());
    return true;
  }

  async function create() {
    const nextOrder = Math.max(0, ...initial.map((r) => r.sortOrder)) + 10;
    const ok = await call(
      "/api/v1/admin/insurers",
      { method: "POST", body: JSON.stringify({ name, kind, sortOrder: nextOrder }) },
      "Could not add the insurer.",
    );
    if (ok) setName("");
  }

  function patch(row: InsurerAdminRow, body: Record<string, unknown>) {
    void call(
      `/api/v1/admin/insurers/${encodeURIComponent(row.id)}`,
      { method: "PATCH", body: JSON.stringify(body) },
      "Could not update the insurer.",
    );
  }

  function remove(row: InsurerAdminRow) {
    void call(
      `/api/v1/admin/insurers/${encodeURIComponent(row.id)}`,
      { method: "DELETE" },
      "Could not delete the insurer.",
    );
  }

  const columns: DataTableColumn<InsurerAdminRow>[] = [
    {
      id: "name",
      header: "Name",
      primary: true,
      sortValue: (r) => r.name,
      cell: (r) => <span className="font-medium">{r.name}</span>,
    },
    {
      id: "kind",
      header: "Type",
      sortValue: (r) => r.kind,
      cell: (r) => (
        <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", HUE_TILE[KIND_HUE[r.kind]])}>
          {KIND_LABEL[r.kind]}
        </span>
      ),
    },
    {
      id: "status",
      exportValue: (r) => (r.isActive ? "Active" : "Hidden"),
      header: "Status",
      sortValue: (r) => (r.isActive ? 1 : 0),
      cell: (r) => (
        <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} label={r.isActive ? "Active" : "Inactive"} dot={false} />
      ),
    },
    {
      id: "sort",
      header: "Order",
      sortValue: (r) => r.sortOrder,
      cell: (r) => (
        <input
          type="number"
          defaultValue={r.sortOrder}
          min={0}
          max={10000}
          aria-label={`Order for ${r.name}`}
          className="uv-input h-8 w-20 text-sm"
          onBlur={(e) => {
            const v = Number(e.target.value);
            if (Number.isInteger(v) && v !== r.sortOrder) patch(r, { sortOrder: v });
          }}
        />
      ),
    },
  ];

  return (
    <section className="flex flex-col gap-3">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <DataTable
        tableId="admin.catalog.insurers"
        columns={columns}
        rows={pageRows}
        exportRows={filtered}
        total={filtered.length}
        page={page}
        pageSize={pageSize}
        rowKey={(r) => r.id}
        searchPlaceholder="Search insurers and TPAs…"
        emptyTitle="No insurers yet"
        filteredEmptyTitle="No matches"
        enableExport
        filters={[
          {
            id: "kind",
            label: "Type",
            options: [
              { value: "insurer", label: "Insurers" },
              { value: "tpa", label: "TPAs" },
              { value: "government", label: "Government schemes" },
            ],
          },
          {
            id: "status",
            label: "Status",
            options: [
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ],
          },
        ]}
        primaryAction={
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="uv-input h-9 min-w-[12rem] text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Star Health"
              aria-label="New insurer name"
            />
            <select
              className="uv-input h-9 text-sm"
              value={kind}
              onChange={(e) => setKind(e.target.value as InsurerAdminRow["kind"])}
              aria-label="Type"
            >
              <option value="insurer">Insurer</option>
              <option value="tpa">TPA</option>
              <option value="government">Government scheme</option>
            </select>
            <button
              type="button"
              className="uv-btn-primary h-9 px-3 text-sm"
              disabled={pending || name.trim().length < 2}
              onClick={() => void create()}
            >
              + New
            </button>
          </div>
        }
        rowActions={(r) => (
          <Menu.Root>
            <Menu.Trigger
              aria-label={`Actions for ${r.name}`}
              className="db-press inline-flex size-9 items-center justify-center rounded-[8px] hover:bg-foreground/[.06]"
            >
              <MoreHorizontal className="size-4" aria-hidden />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={4} className="z-50">
                <Menu.Popup className="db-popover min-w-44 rounded-[12px] border border-border bg-popover p-1 shadow-med outline-none">
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() => patch(r, { isActive: !r.isActive })}
                  >
                    {r.isActive ? "Deactivate" : "Activate"}
                  </Menu.Item>
                  {(["insurer", "tpa", "government"] as const)
                    .filter((k) => k !== r.kind)
                    .map((k) => (
                      <Menu.Item
                        key={k}
                        className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                        onClick={() => patch(r, { kind: k })}
                      >
                        Mark as {KIND_LABEL[k].toLowerCase()}
                      </Menu.Item>
                    ))}
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm text-destructive outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() => remove(r)}
                  >
                    Delete
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        )}
      />
      <p className="text-xs text-muted-foreground">
        An insurer that patients have saved on a policy is deactivated rather than deleted.
      </p>
    </section>
  );
}
