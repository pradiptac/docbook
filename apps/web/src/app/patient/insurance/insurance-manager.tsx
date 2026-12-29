"use client";

import { useMemo, useState } from "react";
import { CalendarClock, Pencil, Plus, ShieldCheck, Trash2, User } from "lucide-react";
import { HUE_TILE, hueFor } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { formatDateKey } from "@/lib/format-ist";
import { DateField } from "@/components/forms/date-field";
import { DataList } from "@/components/ui/data-list/data-list";
import { askConfirm } from "@/components/ui/ask";

type Kind = "insurer" | "tpa" | "government";
type Policy = {
  id: string;
  providerId: string;
  providerName: string;
  providerKind: Kind;
  familyMemberId: string | null;
  familyMemberName: string | null;
  policyLast4: string | null;
  holderName: string | null;
  validUntil: string | null;
};
type Insurer = { id: string; name: string; kind: Kind };
type Member = { id: string; name: string; relationship: string };

const KIND_GROUP: Array<{ kind: Kind; label: string }> = [
  { kind: "insurer", label: "Insurers" },
  { kind: "tpa", label: "TPAs" },
  { kind: "government", label: "Government schemes" },
];

type Draft = {
  providerId: string;
  familyMemberId: string;
  policyNumber: string;
  holderName: string;
  validUntil: string;
};

function emptyDraft(selfName: string): Draft {
  return { providerId: "", familyMemberId: "", policyNumber: "", holderName: selfName, validUntil: "" };
}

function formatDate(iso: string): string {
  return formatDateKey(iso);
}

function isExpired(iso: string | null): boolean {
  return Boolean(iso && iso < new Date().toISOString().slice(0, 10));
}

export function InsuranceManager({
  initial,
  insurers,
  family,
  selfName,
}: {
  initial: Policy[];
  insurers: Insurer[];
  family: Member[];
  selfName: string;
}) {
  const [policies, setPolicies] = useState<Policy[]>(initial);
  const [editingId, setEditingId] = useState<string | "new" | null>(initial.length ? null : "new");
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(selfName));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const grouped = useMemo(
    () => KIND_GROUP.map((g) => ({ ...g, items: insurers.filter((i) => i.kind === g.kind) })).filter((g) => g.items.length),
    [insurers],
  );

  function startNew() {
    setDraft(emptyDraft(selfName));
    setError(null);
    setEditingId("new");
  }

  function startEdit(p: Policy) {
    setDraft({
      providerId: p.providerId,
      familyMemberId: p.familyMemberId ?? "",
      policyNumber: "",
      holderName: p.holderName ?? "",
      validUntil: p.validUntil ?? "",
    });
    setError(null);
    setEditingId(p.id);
  }

  async function save() {
    setBusy(true);
    setError(null);
    const isNew = editingId === "new";
    const payload: Record<string, unknown> = {
      providerId: draft.providerId,
      familyMemberId: draft.familyMemberId || null,
      holderName: draft.holderName.trim(),
      validUntil: draft.validUntil || null,
    };
    if (isNew || draft.policyNumber.trim()) payload.policyNumber = draft.policyNumber.trim();
    try {
      const res = await fetch(isNew ? "/api/v1/me/insurance" : `/api/v1/me/insurance/${encodeURIComponent(editingId!)}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as (Policy & { message?: string }) | null;
      if (!res.ok || !body) {
        setError(body?.message ?? "Could not save the policy. Please check the details.");
        return;
      }
      setPolicies((prev) => (isNew ? [...prev, body] : prev.map((p) => (p.id === body.id ? body : p))));
      setEditingId(null);
    } finally {
      setBusy(false);
    }
  }

  async function remove(p: Policy) {
    if (!(await askConfirm(`Remove the ${p.providerName} policy?`, { confirmLabel: "Remove", destructive: true }))) return;
    setError(null);
    const res = await fetch(`/api/v1/me/insurance/${encodeURIComponent(p.id)}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Could not remove the policy. Please try again.");
      return;
    }
    setPolicies((prev) => prev.filter((x) => x.id !== p.id));
    if (editingId === p.id) setEditingId(null);
  }

  const actions = (p: Policy) => (
    <div className="flex gap-2">
      <button type="button" className="uv-btn-ghost h-9 gap-1.5 px-3 text-sm" onClick={() => startEdit(p)}>
        <Pencil className="size-4" aria-hidden /> Edit
      </button>
      <button
        type="button"
        className="uv-btn-ghost h-9 gap-1.5 px-3 text-sm text-muted-foreground"
        onClick={() => void remove(p)}
      >
        <Trash2 className="size-4" aria-hidden /> Remove
      </button>
    </div>
  );

  const isNew = editingId === "new";
  const canSave =
    draft.providerId &&
    draft.holderName.trim().length >= 2 &&
    (isNew ? draft.policyNumber.trim().length >= 4 : true);

  return (
    <div className="flex flex-col gap-4">
      {policies.length ? (
        <DataList
          listId="patient-insurance"
          label="Insurance policies"
          cardsClassName="grid gap-3 sm:grid-cols-2"
          columns={[
            { id: "insurer", header: "Insurer or scheme" },
            { id: "covers", header: "Covers" },
            { id: "policy", header: "Policy ending" },
            { id: "holder", header: "Policy holder" },
            { id: "until", header: "Valid until" },
            { id: "actions", header: "Actions", actions: true },
          ]}
          rows={policies.map((p) => ({
            id: p.id,
            cells: {
              insurer: { v: p.providerName, node: <span className="font-medium">{p.providerName}</span> },
              covers: { v: p.familyMemberName ?? "Myself" },
              policy: { v: p.policyLast4 },
              holder: { v: p.holderName },
              until: {
                v: p.validUntil ? `${formatDate(p.validUntil)}${isExpired(p.validUntil) ? " (ended)" : ""}` : null,
                sort: p.validUntil,
              },
              actions: { v: null, node: actions(p) },
            },
            card: (
            <div className="uv-panel flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-xl", HUE_TILE[hueFor(p.providerName)])}>
                  <ShieldCheck className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground">{p.providerName}</p>
                  <p className="text-sm text-muted-foreground">
                    Policy ending {p.policyLast4 ? `•••• ${p.policyLast4}` : "not saved"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-hue-sky-soft px-2 py-0.5 font-medium text-hue-sky">
                  <User className="size-3" aria-hidden />
                  {p.familyMemberName ?? "Myself"}
                </span>
                {p.validUntil ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                      isExpired(p.validUntil) ? "bg-hue-amber-soft text-hue-amber" : "bg-hue-mint-soft text-hue-mint",
                    )}
                  >
                    <CalendarClock className="size-3" aria-hidden />
                    {isExpired(p.validUntil) ? "Ended" : "Valid until"} {formatDate(p.validUntil)}
                  </span>
                ) : null}
                {p.holderName ? (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Holder: {p.holderName}</span>
                ) : null}
              </div>
              {actions(p)}
            </div>
            ),
          }))}
        />
      ) : editingId !== "new" ? (
        <p className="uv-panel p-4 text-sm text-muted-foreground">No policies saved yet.</p>
      ) : null}

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      {editingId ? (
        <form
          className="uv-panel flex flex-col gap-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <h2 className="font-semibold text-foreground">{isNew ? "Add a policy" : "Edit policy"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Insurer or scheme
              <select
                required
                className="uv-input h-10"
                value={draft.providerId}
                onChange={(e) => setDraft({ ...draft, providerId: e.target.value })}
              >
                <option value="">Choose…</option>
                {grouped.map((g) => (
                  <optgroup key={g.kind} label={g.label}>
                    {g.items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Covers
              <select
                className="uv-input h-10"
                value={draft.familyMemberId}
                onChange={(e) => {
                  const id = e.target.value;
                  const member = family.find((m) => m.id === id);
                  setDraft({ ...draft, familyMemberId: id, holderName: member ? draft.holderName || member.name : draft.holderName });
                }}
              >
                <option value="">Myself</option>
                {family.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.relationship.toLowerCase()})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Policy number
              <input
                className="uv-input h-10"
                value={draft.policyNumber}
                onChange={(e) => setDraft({ ...draft, policyNumber: e.target.value })}
                placeholder={isNew ? "As printed on your card" : "Leave blank to keep the saved number"}
                autoComplete="off"
                inputMode="text"
                maxLength={40}
                required={isNew}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Policy holder
              <input
                className="uv-input h-10"
                value={draft.holderName}
                onChange={(e) => setDraft({ ...draft, holderName: e.target.value })}
                maxLength={120}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Valid until <span className="font-normal text-muted-foreground">(optional)</span>
              <DateField value={draft.validUntil} onChange={(key) => setDraft({ ...draft, validUntil: key })} />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="uv-btn-primary h-10 px-4 text-sm" disabled={!canSave || busy}>
              {busy ? "Saving…" : "Save policy"}
            </button>
            {policies.length || !isNew ? (
              <button type="button" className="uv-btn-ghost h-10 px-4 text-sm" onClick={() => setEditingId(null)}>
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      ) : (
        <button type="button" className="uv-btn-primary h-10 w-fit gap-1.5 px-4 text-sm" onClick={startNew}>
          <Plus className="size-4" aria-hidden /> Add a policy
        </button>
      )}
    </div>
  );
}
