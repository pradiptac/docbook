"use client";

import { useMemo, useState, useTransition } from "react";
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
  tags: string[];
  adminNote: string | null;
  createdAt: string;
};

export function TicketsTable({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = searchParams.get("status");
  const tagFilter = searchParams.get("tag");
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(() => {
    return initial.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (tagFilter && !r.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return (
        r.subject.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q)
      );
    });
  }, [initial, q, statusFilter, tagFilter]);

  const total = filtered.length;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function setStatus(id: string, status: string): Promise<boolean> {
    const res = await fetch(
      `/api/v1/admin/support-tickets/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );
    if (!res.ok) return false;
    startTransition(() => router.refresh());
    return true;
  }

  const columns: DataTableColumn<Row>[] = [
    {
      id: "subject",
      header: "Subject",
      primary: true,
      sortValue: (r) => r.subject,
      cell: (r) => (
        <div className="min-w-0">
          <p className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium">{r.subject}</span>
            {r.tags.map((tag) => (
              <span key={tag} className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-ink">
                {tag}
              </span>
            ))}
          </p>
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
      exportValue: (r) => r.body,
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
      exportRows={filtered}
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
        {
          id: "tag",
          label: "Tag",
          options: [{ value: "content", label: "Content (article proposals)" }],
        },
      ]}
      rowActions={(r) => (
        <StatusEditor
          key={`${r.id}:${r.status}`}
          current={r.status}
          busy={pending}
          onSave={(status) => setStatus(r.id, status)}
        />
      )}
    />
  );
}

const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;

/** Pick a status, then Save: nothing changes until Save is pressed. */
function StatusEditor({
  current,
  busy,
  onSave,
}: {
  current: string;
  busy: boolean;
  onSave: (status: string) => Promise<boolean>;
}) {
  const [value, setValue] = useState(current);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const changed = value !== current;

  return (
    <div className="flex items-center justify-end gap-2">
      {failed ? (
        <span role="alert" className="text-xs text-destructive">
          Not saved
        </span>
      ) : null}
      <select
        aria-label="Ticket status"
        className="uv-field h-8 w-[8.5rem] text-xs md:h-8"
        value={value}
        disabled={saving}
        onChange={(e) => {
          setValue(e.target.value);
          setFailed(false);
        }}
      >
        {TICKET_STATUSES.map((s) => (
          <option key={s} value={s}>
            {getStatusMeta(s).label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="uv-btn-primary h-8 px-3 text-xs md:h-8"
        disabled={!changed || saving || busy}
        onClick={async () => {
          setSaving(true);
          const ok = await onSave(value);
          setSaving(false);
          setFailed(!ok);
        }}
      >
        {saving ? "Saving…" : "Save"}
      </button>
    </div>
  );
}
