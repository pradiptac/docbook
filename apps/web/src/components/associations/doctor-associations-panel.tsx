"use client";

import { useState, startTransition } from "react";
import type { ClinicCandidate } from "@docbook/business-logic";
import { Badge } from "@/components/ui/badge";
import { SearchPicker } from "./search-picker";
import {
  ASSOCIATION_TYPES,
  associationStatusMeta,
  associationTypeLabel,
} from "./association-meta";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "who", header: "Clinic" },
  { id: "branch", header: "Branch" },
  { id: "type", header: "Type" },
  { id: "status", header: "Status" },
  { id: "message", header: "Message" },
  { id: "actions", header: "Actions", actions: true },
];

type Association = {
  id: string;
  status: string;
  type: string;
  message?: string | null;
  clinic: { name: string; slug: string };
  branch: { name: string; slug: string };
};

export function DoctorAssociationsPanel({
  initialRows,
}: {
  initialRows: Association[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [clinic, setClinic] = useState<ClinicCandidate | null>(null);
  const [branchSlug, setBranchSlug] = useState("");
  const [type, setType] = useState<string>("VISITING");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function refresh() {
    const res = await fetch("/api/v1/doctors/me/associations");
    if (!res.ok) throw new Error("Could not load associations");
    const json = (await res.json()) as Association[];
    startTransition(() => setRows(json));
  }

  async function requestJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!clinic || !branchSlug) {
      setError("Choose a clinic and branch first.");
      return;
    }
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/doctors/me/associations/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clinicSlug: clinic.slug,
          branchSlug,
          type,
          message: message.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Request failed");
      setNotice(`Request sent to ${clinic.name}.`);
      setClinic(null);
      setBranchSlug("");
      setMessage("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setPending(false);
    }
  }

  async function act(id: string, action: "accept" | "reject" | "cancel") {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/doctors/me/associations/${id}/${action}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: action === "accept" ? JSON.stringify({}) : undefined,
        },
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
      {row.status === "INVITED" ? (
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
      {row.status === "REQUESTED" ? (
        <button
          type="button"
          disabled={pending}
          className="uv-btn-secondary h-9 px-3 text-sm"
          onClick={() => void act(row.id, "cancel")}
        >
          Withdraw request
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => void requestJoin(e)}
      >
        <h2 className="text-lg font-medium">Request to join a clinic</h2>
        <SearchPicker<ClinicCandidate>
          label="Clinic"
          placeholder="Search by clinic name, branch or city"
          endpoint="/api/v1/doctors/me/associations/clinic-options"
          emptyText="No approved clinic matches that search."
          value={clinic}
          onChange={(c) => {
            setClinic(c);
            setBranchSlug(c?.branches[0]?.slug ?? "");
          }}
          toOption={(c) => ({
            id: c.slug,
            title: c.name,
            subtitle: c.branches
              .map((b) => `${b.name}, ${b.city}`)
              .join(" · "),
          })}
        />
        {clinic ? (
          <label className="flex flex-col gap-1 text-sm">
            Branch
            <select
              required
              className="uv-field"
              value={branchSlug}
              onChange={(e) => setBranchSlug(e.target.value)}
            >
              {clinic.branches.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name} — {b.city}
                </option>
              ))}
            </select>
          </label>
        ) : null}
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
          Message to the clinic (optional)
          <textarea
            className="uv-field min-h-20"
            maxLength={500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={pending || !clinic || !branchSlug}
          className="uv-btn-primary w-fit disabled:opacity-50"
        >
          Send request
        </button>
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
        <h2 className="text-lg font-medium">Your associations</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">None yet.</p>
        ) : (
          <DataList
            listId="doctor-associations"
            label="Associations"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-3 text-sm"
            rows={rows.map((row) => ({
              id: row.id,
              cells: {
                who: { v: row.clinic.name, node: <strong className="font-medium">{row.clinic.name}</strong> },
                branch: { v: row.branch.name },
                type: { v: associationTypeLabel(row.type) },
                status: {
                  v: associationStatusMeta(row.status, "doctor").label,
                  node: (
                    <Badge tone={associationStatusMeta(row.status, "doctor").tone} dot>
                      {associationStatusMeta(row.status, "doctor").label}
                    </Badge>
                  ),
                },
                message: { v: row.message },
                actions: { v: null, node: buttons(row) },
              },
              card: (
                <div className="flex flex-col gap-2 border-t border-border pt-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <strong>{row.clinic.name}</strong>
                    <span className="text-muted-foreground">
                      {row.branch.name} · {associationTypeLabel(row.type)}
                    </span>
                    <Badge tone={associationStatusMeta(row.status, "doctor").tone} dot>
                      {associationStatusMeta(row.status, "doctor").label}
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
