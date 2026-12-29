"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { Menu } from "@base-ui/react/menu";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";

export type CatalogRow = {
  id: string;
  name: string;
  slug: string;
  sortOrder?: number;
  isActive?: boolean;
};

type Props = {
  kind:
    | "specialities"
    | "qualifications"
    | "departments"
    | "councils"
    | "languages"
    | "states";
  title: string;
  placeholder: string;
  initial: CatalogRow[];
};

export function CatalogManager({ kind, title, placeholder, initial }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = searchParams.get("status");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(() => {
    return initial.filter((row) => {
      if (statusFilter === "active" && row.isActive === false) return false;
      if (statusFilter === "inactive" && row.isActive !== false) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.slug.toLowerCase().includes(q)
      );
    });
  }, [initial, q, statusFilter]);

  const total = filtered.length;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function create() {
    setError(null);
    const res = await fetch(`/api/v1/admin/${kind}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Create failed.");
      return;
    }
    setName("");
    startTransition(() => router.refresh());
  }

  async function toggleActive(row: CatalogRow) {
    setError(null);
    const res = await fetch(
      `/api/v1/admin/${kind}/${encodeURIComponent(row.id)}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: !(row.isActive ?? true) }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Update failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  async function remove(id: string) {
    setError(null);
    const res = await fetch(`/api/v1/admin/${kind}/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 204) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Delete failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  const columns: DataTableColumn<CatalogRow>[] = [
    {
      id: "name",
      header: "Name",
      primary: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.name}</p>
          <p className="truncate text-xs text-muted-foreground md:hidden">
            /{r.slug}
          </p>
        </div>
      ),
    },
    {
      id: "slug",
      header: "Slug",
      sortValue: (r) => r.slug,
      cell: (r) => (
        <span className="text-muted-foreground">/{r.slug}</span>
      ),
    },
    {
      id: "status",
      exportValue: (r) => (r.isActive === false ? "Hidden" : "Active"),
      header: "Status",
      sortValue: (r) => (r.isActive === false ? 0 : 1),
      cell: (r) => (
        <StatusBadge
          status={r.isActive === false ? "INACTIVE" : "ACTIVE"}
          label={r.isActive === false ? "Inactive" : "Active"}
          dot={false}
        />
      ),
    },
    {
      id: "sort",
      header: "Order",
      sortValue: (r) => r.sortOrder ?? 0,
      cell: (r) => r.sortOrder ?? 0,
      hiddenByDefault: true,
    },
  ];

  return (
    <section className="flex flex-col gap-3">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <DataTable
        tableId={`admin.catalog.${kind}`}
        columns={columns}
        rows={pageRows}
        exportRows={filtered}
        total={total}
        page={page}
        pageSize={pageSize}
        rowKey={(r) => r.id}
        searchPlaceholder={`Search ${title.toLowerCase()}…`}
        emptyTitle={`No ${title.toLowerCase()} yet`}
        filteredEmptyTitle="No matches"
        enableExport
        filters={[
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
              placeholder={placeholder}
              aria-label={`New ${title}`}
            />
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
                <Menu.Popup className="db-popover min-w-40 rounded-[12px] border border-border bg-popover p-1 shadow-med outline-none">
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() => void toggleActive(r)}
                  >
                    {r.isActive === false ? "Activate" : "Deactivate"}
                  </Menu.Item>
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm text-destructive outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() => void remove(r.id)}
                  >
                    Delete
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        )}
      />
    </section>
  );
}
