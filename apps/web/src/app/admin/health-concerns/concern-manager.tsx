"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MoreHorizontal, Plus, X } from "lucide-react";
import { Menu } from "@base-ui/react/menu";
import { ICON_OPTIONS } from "@docbook/business-logic/page-builder";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { CmsIcon } from "@/components/cms/cms-icons";
import { askConfirm } from "@/components/ui/ask";

type Kind = "PROBLEM" | "BODY_AREA";

export type ConcernRow = {
  id: string;
  slug: string;
  name: string;
  hindiName: string | null;
  kind: Kind;
  keywords: string[];
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  speciality: { id: string; name: string; slug: string };
};

type Speciality = { id: string; name: string; slug: string };

type Draft = {
  id: string | null;
  name: string;
  hindiName: string;
  kind: Kind;
  specialityId: string;
  icon: string;
  keywords: string[];
  sortOrder: number;
  isActive: boolean;
};

const KIND_LABEL: Record<Kind, string> = { PROBLEM: "Problem", BODY_AREA: "Body area" };

function emptyDraft(specialities: Speciality[], nextOrder: number): Draft {
  return {
    id: null,
    name: "",
    hindiName: "",
    kind: "PROBLEM",
    specialityId: specialities[0]?.id ?? "",
    icon: "stethoscope",
    keywords: [],
    sortOrder: nextOrder,
    isActive: true,
  };
}

async function errorOf(res: Response, fallback: string) {
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  return body?.message ?? fallback;
}

export function ConcernManager({ initial, specialities }: { initial: ConcernRow[]; specialities: Speciality[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(specialities, initial.length));
  const [keyword, setKeyword] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const kindFilter = searchParams.get("kind");
  const statusFilter = searchParams.get("status");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(
    () =>
      initial.filter((r) => {
        if (kindFilter && r.kind !== kindFilter) return false;
        if (statusFilter === "active" && !r.isActive) return false;
        if (statusFilter === "inactive" && r.isActive) return false;
        if (!q) return true;
        return [r.name, r.hindiName ?? "", r.slug, r.speciality.name, ...r.keywords].some((v) => v.toLowerCase().includes(q));
      }),
    [initial, q, kindFilter, statusFilter],
  );
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  function open(row?: ConcernRow) {
    setError(null);
    setKeyword("");
    setDraft(
      row
        ? {
            id: row.id,
            name: row.name,
            hindiName: row.hindiName ?? "",
            kind: row.kind,
            specialityId: row.speciality.id,
            icon: row.icon ?? "stethoscope",
            keywords: row.keywords,
            sortOrder: row.sortOrder,
            isActive: row.isActive,
          }
        : emptyDraft(specialities, initial.length),
    );
    dialogRef.current?.showModal();
  }

  function addKeyword() {
    const parts = keyword
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k.length >= 2);
    if (!parts.length) return;
    setDraft((d) => ({ ...d, keywords: [...new Set([...d.keywords, ...parts])].slice(0, 40) }));
    setKeyword("");
  }

  async function save() {
    setError(null);
    const body = {
      name: draft.name,
      hindiName: draft.hindiName || null,
      kind: draft.kind,
      specialityId: draft.specialityId,
      icon: draft.icon || null,
      keywords: draft.keywords,
      sortOrder: draft.sortOrder,
      isActive: draft.isActive,
    };
    const res = await fetch(
      draft.id ? `/api/v1/admin/health-concerns/${encodeURIComponent(draft.id)}` : "/api/v1/admin/health-concerns",
      {
        method: draft.id ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    if (!res.ok) {
      setError(await errorOf(res, "Could not save. Check the fields and try again."));
      return;
    }
    dialogRef.current?.close();
    startTransition(() => router.refresh());
  }

  async function patch(row: ConcernRow, body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/v1/admin/health-concerns/${encodeURIComponent(row.id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setError(await errorOf(res, "Update failed."));
      return;
    }
    startTransition(() => router.refresh());
  }

  async function remove(row: ConcernRow) {
    if (!(await askConfirm(`Delete “${row.name}”? Search will stop understanding its keywords.`, { confirmLabel: "Delete", destructive: true }))) return;
    setError(null);
    const res = await fetch(`/api/v1/admin/health-concerns/${encodeURIComponent(row.id)}`, { method: "DELETE" });
    if (!res.ok && res.status !== 204) {
      setError(await errorOf(res, "Delete failed."));
      return;
    }
    startTransition(() => router.refresh());
  }

  const columns: DataTableColumn<ConcernRow>[] = [
    {
      id: "name",
      header: "Name",
      primary: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
            <CmsIcon name={r.icon} className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{r.name}</p>
            <p className="truncate text-xs text-muted-foreground">{r.hindiName ?? `/${r.slug}`}</p>
          </div>
        </div>
      ),
    },
    {
      id: "kind",
      header: "Type",
      sortValue: (r) => r.kind,
      cell: (r) => <span className="text-muted-foreground">{KIND_LABEL[r.kind]}</span>,
    },
    {
      id: "speciality",
      header: "Opens",
      sortValue: (r) => r.speciality.name,
      cell: (r) => r.speciality.name,
    },
    {
      id: "keywords",
      exportValue: (r) => r.keywords.join(", "),
      header: "Keywords",
      cell: (r) => (
        <span className="line-clamp-2 max-w-[22rem] text-xs text-muted-foreground" title={r.keywords.join(", ")}>
          {r.keywords.join(", ") || "—"}
        </span>
      ),
    },
    {
      id: "sort",
      header: "Order",
      align: "right",
      sortValue: (r) => r.sortOrder,
      cell: (r) => r.sortOrder,
    },
    {
      id: "status",
      exportValue: (r) => (r.isActive ? "Active" : "Hidden"),
      header: "Status",
      sortValue: (r) => (r.isActive ? 1 : 0),
      cell: (r) => (
        <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} label={r.isActive ? "Active" : "Hidden"} dot={false} />
      ),
    },
  ];

  const itemClass =
    "flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]";

  return (
    <section className="flex flex-col gap-3">
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <DataTable
        tableId="admin.health-concerns"
        columns={columns}
        rows={pageRows}
        exportRows={filtered}
        total={filtered.length}
        page={page}
        pageSize={pageSize}
        rowKey={(r) => r.id}
        searchPlaceholder="Search names, keywords or specialities…"
        emptyTitle="No problems or body areas yet"
        filteredEmptyTitle="No matches"
        enableExport
        filters={[
          {
            id: "kind",
            label: "Type",
            options: [
              { value: "PROBLEM", label: "Problems" },
              { value: "BODY_AREA", label: "Body areas" },
            ],
          },
          {
            id: "status",
            label: "Status",
            options: [
              { value: "active", label: "Active" },
              { value: "inactive", label: "Hidden" },
            ],
          },
        ]}
        primaryAction={
          <button type="button" className="uv-btn-primary inline-flex h-9 items-center gap-1.5 px-3 text-sm" onClick={() => open()}>
            <Plus className="size-4" aria-hidden />
            New
          </button>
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
                  <Menu.Item className={itemClass} onClick={() => open(r)}>
                    Edit
                  </Menu.Item>
                  <Menu.Item className={itemClass} onClick={() => void patch(r, { isActive: !r.isActive })}>
                    {r.isActive ? "Hide" : "Show"}
                  </Menu.Item>
                  <Menu.Item className={`${itemClass} text-destructive`} onClick={() => void remove(r)}>
                    Delete
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        )}
      />

      <dialog
        ref={dialogRef}
        aria-label={draft.id ? "Edit problem or body area" : "New problem or body area"}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/40"
      >
        <form
          method="dialog"
          className="flex flex-col gap-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{draft.id ? "Edit" : "New"} problem or body area</h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex size-9 items-center justify-center rounded-full hover:bg-foreground/[.06]"
            >
              <X className="size-4" aria-hidden />
              <span className="sr-only">Close</span>
            </button>
          </div>

          <div className="inline-flex w-fit rounded-xl bg-muted p-1" role="radiogroup" aria-label="Type">
            {(["PROBLEM", "BODY_AREA"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={draft.kind === k}
                onClick={() => setDraft((d) => ({ ...d, kind: k }))}
                className={`h-8 rounded-lg px-3 text-sm font-medium ${
                  draft.kind === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                }`}
              >
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              Name (English)
              <input
                className="uv-input h-10"
                required
                minLength={2}
                maxLength={80}
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="e.g. Tooth pain"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Name (Hindi)
              <input
                className="uv-input h-10"
                lang="hi"
                maxLength={80}
                value={draft.hindiName}
                onChange={(e) => setDraft((d) => ({ ...d, hindiName: e.target.value }))}
                placeholder="e.g. दांत दर्द"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Opens doctors in
              <select
                className="uv-input h-10"
                required
                value={draft.specialityId}
                onChange={(e) => setDraft((d) => ({ ...d, specialityId: e.target.value }))}
              >
                {specialities.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Icon
              <span className="flex items-center gap-2">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                  <CmsIcon name={draft.icon} className="size-4" />
                </span>
                <select
                  className="uv-input h-10 flex-1"
                  value={draft.icon}
                  onChange={(e) => setDraft((d) => ({ ...d, icon: e.target.value }))}
                >
                  {ICON_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          </div>

          <div className="flex flex-col gap-1.5 text-sm">
            <span>Keywords patients might type</span>
            <div className="flex flex-wrap gap-1.5">
              {draft.keywords.map((k) => (
                <span key={k} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs">
                  {k}
                  <button
                    type="button"
                    aria-label={`Remove ${k}`}
                    onClick={() => setDraft((d) => ({ ...d, keywords: d.keywords.filter((x) => x !== k) }))}
                    className="rounded-full hover:text-destructive"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="uv-input h-10 flex-1"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addKeyword();
                  }
                }}
                placeholder="daant dard, toothache, दांत"
                aria-label="Add keywords"
              />
              <button type="button" className="uv-btn-secondary h-10 px-3 text-sm" onClick={addKeyword}>
                Add
              </button>
            </div>
            <span className="text-xs text-muted-foreground">
              Whole words, any case. The longest matching phrase wins, so add two-word phrases like
              &ldquo;pet dard&rdquo; for precision.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              Order
              <input
                type="number"
                min={0}
                max={10000}
                className="uv-input h-9 w-24"
                value={draft.sortOrder}
                onChange={(e) => setDraft((d) => ({ ...d, sortOrder: Number(e.target.value) || 0 }))}
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={(e) => setDraft((d) => ({ ...d, isActive: e.target.checked }))}
              />
              Show to patients
            </label>
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button type="button" className="uv-btn-secondary h-10 px-4 text-sm" onClick={() => dialogRef.current?.close()}>
              Cancel
            </button>
            <button
              type="submit"
              className="uv-btn-primary h-10 px-4 text-sm"
              disabled={pending || draft.name.trim().length < 2 || !draft.specialityId}
            >
              {draft.id ? "Save changes" : "Add"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
