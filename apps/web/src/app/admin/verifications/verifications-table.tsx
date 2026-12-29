"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDateTime } from "@/lib/status";
import {
  VerificationDecisionButtons,
  allowedDecisions,
  submitVerificationDecision,
  type VerificationDecision,
} from "./decision-buttons";
import { askText } from "@/components/ui/ask";

const AWAITING = new Set(["PENDING", "UNDER_REVIEW"]);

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
  // Default view matches the overview's "Pending" counts: awaiting review only.
  const statusFilter = searchParams.get("status") ?? "AWAITING";
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [bulkNote, setBulkNote] = useState<string | null>(null);
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? "25");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (kindFilter && r.kind !== kindFilter) return false;
      if (statusFilter === "AWAITING") {
        if (!AWAITING.has(r.status)) return false;
      } else if (statusFilter !== "ALL" && r.status !== statusFilter) {
        return false;
      }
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

  const byKey = useMemo(
    () => new Map(rows.map((r) => [`${r.kind}:${r.id}`, r])),
    [rows],
  );

  async function runBulk(keys: string[], decision: VerificationDecision) {
    let reason: string | undefined;
    if (decision === "reject") {
      reason = (await askText(`Rejection reason for ${keys.length} profile(s)`))?.trim();
      if (!reason) return;
    }
    const targets = keys
      .map((k) => byKey.get(k))
      .filter((r): r is VerificationRow => {
        if (!r) return false;
        const allowed = allowedDecisions(r.status);
        return decision === "approve"
          ? allowed.approve
          : decision === "reject"
            ? allowed.reject
            : decision === "under_review"
              ? allowed.claim
              : allowed.suspend;
      });
    const skipped = keys.length - targets.length;
    setBulkNote(`Working on ${targets.length}…`);
    const results = await Promise.all(
      targets.map((r) =>
        submitVerificationDecision(r.kind, r.id, decision, reason),
      ),
    );
    const failed = results.filter(Boolean).length;
    const done = targets.length - failed;
    setBulkNote(
      [
        `${done} updated`,
        failed ? `${failed} failed` : null,
        skipped ? `${skipped} skipped (not allowed in their status)` : null,
      ]
        .filter(Boolean)
        .join(" · "),
    );
    startTransition(() => router.refresh());
  }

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
      exportValue: (r) => r.meta,
      header: "Details",
      cell: (r) => (
        <span className="text-muted-foreground">{r.meta}</span>
      ),
      hiddenByDefault: true,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {bulkNote ? (
        <p className="text-sm text-muted-foreground" role="status">
          {bulkNote}
        </p>
      ) : null}
    <DataTable
      tableId="admin.verifications"
      columns={columns}
      rows={pageRows}
      exportRows={filtered}
      total={total}
      page={page}
      pageSize={pageSize}
      rowKey={(r) => `${r.kind}:${r.id}`}
      searchPlaceholder="Search name, email, or slug"
      emptyTitle={
        statusFilter === "AWAITING"
          ? "Nothing awaiting review"
          : "Verification queue is empty"
      }
      selectable
      bulkActions={[
        {
          id: "approve",
          label: "Approve",
          onClick: (keys) => runBulk(keys, "approve"),
        },
        {
          id: "claim",
          label: "Claim review",
          onClick: (keys) => runBulk(keys, "under_review"),
        },
        {
          id: "reject",
          label: "Reject…",
          destructive: true,
          onClick: (keys) => runBulk(keys, "reject"),
        },
      ]}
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
            { value: "AWAITING", label: "Awaiting review" },
            { value: "ALL", label: "All statuses" },
            { value: "PENDING", label: "Pending" },
            { value: "UNDER_REVIEW", label: "Under review" },
            { value: "APPROVED", label: "Approved" },
            { value: "REJECTED", label: "Rejected" },
            { value: "SUSPENDED", label: "Suspended" },
          ],
        },
      ]}
      rowActions={(r) => (
        <VerificationDecisionButtons
          kind={r.kind}
          id={r.id}
          name={r.name}
          status={r.status}
        />
      )}
    />
    </div>
  );
}
