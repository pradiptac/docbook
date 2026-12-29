"use client";

import { useState, startTransition } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import type { DoctorCandidate } from "@docbook/business-logic";
import { Badge } from "@/components/ui/badge";
import { SearchPicker } from "./search-picker";
import {
  ASSOCIATION_TYPES,
  associationStatusMeta,
  associationTypeLabel,
} from "./association-meta";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "who", header: "Doctor" },
  { id: "branch", header: "Branch" },
  { id: "type", header: "Type" },
  { id: "status", header: "Status" },
  { id: "message", header: "Message" },
  { id: "actions", header: "Actions", actions: true },
];

type Branch = { id: string; name: string; slug: string };
type Association = {
  id: string;
  status: string;
  type: string;
  message: string | null;
  inviteToken?: string;
  doctor: { slug: string; displayName: string | null };
  branch: { name: string; slug: string };
};

export function ClinicAssociationsPanel({
  branches,
  initialRows,
}: {
  branches: Branch[];
  initialRows: Association[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [doctor, setDoctor] = useState<DoctorCandidate | null>(null);
  const [type, setType] = useState<string>("VISITING");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [lastToken, setLastToken] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/v1/clinics/me/associations");
    if (!res.ok) throw new Error("Could not load associations");
    const json = (await res.json()) as Association[];
    startTransition(() => setRows(json));
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!doctor) {
      setError("Choose a doctor first.");
      return;
    }
    setPending(true);
    setError(null);
    setNotice(null);
    setLastToken(null);
    try {
      const res = await fetch("/api/v1/clinics/me/associations/invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          doctorSlug: doctor.slug,
          clinicBranchId: branchId,
          type,
          message: message.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Invite failed");
      if (json.inviteToken) setLastToken(json.inviteToken);
      setNotice(`Invite sent to ${doctor.name}.`);
      setDoctor(null);
      setMessage("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setPending(false);
    }
  }

  async function act(
    id: string,
    action: "accept" | "reject" | "cancel" | "end",
  ) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/clinics/me/associations/${id}/${action}`,
        { method: "POST" },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Action failed");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setPending(false);
    }
  }

  const buttons = (row: Association) => (
    <div className="flex flex-wrap gap-2">
      {row.status === "REQUESTED" ? (
        <>
          <button
            type="button"
            disabled={pending}
            className="uv-btn-primary h-9 px-3 text-sm"
            onClick={() => void act(row.id, "accept")}
          >
            Accept
          </button>
          <button
            type="button"
            disabled={pending}
            className="uv-btn-secondary h-9 px-3 text-sm"
            onClick={() => void act(row.id, "reject")}
          >
            Reject
          </button>
        </>
      ) : null}
      {row.status === "INVITED" ? (
        <button
          type="button"
          disabled={pending}
          className="uv-btn-secondary h-9 px-3 text-sm"
          onClick={() => void act(row.id, "cancel")}
        >
          Withdraw invite
        </button>
      ) : null}
      {row.status === "ACTIVE" ? (
        <>
          <button
            type="button"
            disabled={pending}
            className="rounded-lg border border-border px-2 py-1"
            onClick={() => void act(row.id, "end")}
          >
            End
          </button>
          <Link
            href={`/clinic/associations/${encodeURIComponent(row.id)}/hours`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-hue-teal-soft px-2.5 py-1 font-medium text-hue-teal transition-colors hover:border-hue-teal/40"
          >
            <CalendarClock className="size-4" aria-hidden />
            Hours
          </Link>
        </>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-3" onSubmit={(e) => void invite(e)}>
        <h2 className="text-lg font-medium">Invite doctor</h2>
        <SearchPicker<DoctorCandidate>
          label="Doctor"
          placeholder="Search by doctor name or speciality"
          endpoint="/api/v1/clinics/me/associations/doctor-options"
          emptyText="No approved doctor matches that search."
          value={doctor}
          onChange={setDoctor}
          toOption={(d) => ({
            id: d.slug,
            title: d.name,
            subtitle: d.specialities.join(", ") || undefined,
          })}
        />
        <label className="flex flex-col gap-1 text-sm">
          Branch
          <select
            className="uv-field"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Type of association
          <select
            className="uv-field"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {ASSOCIATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {associationTypeLabel(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Message to the doctor (optional)
          <textarea
            className="uv-field min-h-20"
            maxLength={500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={pending || !branchId || !doctor}
          className="uv-btn-primary w-fit disabled:opacity-50"
        >
          Send invite
        </button>
        {lastToken ? (
          <p className="text-xs break-all text-muted-foreground">
            Invite token (share with doctor for deep-link accept): {lastToken}
          </p>
        ) : null}
      </form>

      {notice ? (
        <p className="text-sm text-primary" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Associations</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">None yet.</p>
        ) : (
          <DataList
            listId="clinic-associations"
            label="Associations"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3 text-sm"
            rows={rows.map((row) => ({
              id: row.id,
              cells: {
                who: {
                  v: row.doctor.displayName ?? row.doctor.slug,
                  node: <strong className="font-medium">{row.doctor.displayName ?? row.doctor.slug}</strong>,
                },
                branch: { v: row.branch.name },
                type: { v: associationTypeLabel(row.type) },
                status: {
                  v: associationStatusMeta(row.status, "clinic").label,
                  node: (
                    <Badge tone={associationStatusMeta(row.status, "clinic").tone} dot>
                      {associationStatusMeta(row.status, "clinic").label}
                    </Badge>
                  ),
                },
                message: { v: row.message },
                actions: { v: null, node: buttons(row) },
              },
              card: (
                <div className="flex flex-col gap-2 border-t border-border pt-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <strong>{row.doctor.displayName ?? row.doctor.slug}</strong>
                    <span className="text-muted-foreground">
                      {row.branch.name} · {associationTypeLabel(row.type)}
                    </span>
                    <Badge tone={associationStatusMeta(row.status, "clinic").tone} dot>
                      {associationStatusMeta(row.status, "clinic").label}
                    </Badge>
                  </div>
                  {row.message ? <p className="text-muted-foreground">“{row.message}”</p> : null}
                  {buttons(row)}
                </div>
              ),
            }))}
          />
        )}
      </section>
    </div>
  );
}
