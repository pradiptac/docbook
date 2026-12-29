"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { formatDateTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "key", header: "Key" },
  { id: "scopes", header: "Scopes" },
  { id: "status", header: "Status" },
  { id: "used", header: "Last used" },
  { id: "created", header: "Created" },
  { id: "actions", header: "Actions", actions: true },
];

type ApiKeyRow = {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export function ApiKeysManager({ listPath }: { listPath: string }) {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [name, setName] = useState("");
  const [secretOnce, setSecretOnce] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      setError(null);
      const res = await fetch(listPath, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to load API keys.");
        return;
      }
      setKeys(data.apiKeys ?? []);
    });
  }, [listPath]);

  useEffect(() => {
    load();
  }, [load]);

  function createKey() {
    startTransition(async () => {
      setError(null);
      setSecretOnce(null);
      const res = await fetch(listPath, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, scopes: ["appointments:read"] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to create API key.");
        return;
      }
      setSecretOnce(data.secret ?? null);
      setName("");
      load();
    });
  }

  function revokeKey(id: string) {
    startTransition(async () => {
      setError(null);
      const res = await fetch(`${listPath}/${id}/revoke`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to revoke API key.");
        return;
      }
      load();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {secretOnce ? (
        <section className="uv-panel flex flex-col gap-2 border border-primary/30 p-6 text-sm">
          <h2 className="font-heading text-lg font-medium">Copy secret now</h2>
          <p className="text-muted-foreground">
            This value is shown once. Store it in your HIS vault; DoctorX only
            keeps a hash.
          </p>
          <code className="break-all rounded-md bg-muted/60 p-3 font-mono text-xs">
            {secretOnce}
          </code>
          <button
            type="button"
            className="uv-btn-ghost h-9 w-fit"
            onClick={() => setSecretOnce(null)}
          >
            Dismiss
          </button>
        </section>
      ) : null}

      <section className="uv-panel flex flex-col gap-3 p-6">
        <h2 className="font-heading text-lg font-medium">Create key</h2>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Name</span>
          <input
            className="h-10 min-h-11 rounded-md border border-border bg-background px-3"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="e.g. HIS integration"
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Default scope is appointments:read. Broaden via API if needed.
        </p>
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          disabled={pending || name.trim().length < 2}
          onClick={createKey}
          title={
            name.trim().length < 2
              ? "Enter a name with at least 2 characters"
              : undefined
          }
        >
          {pending ? "Working…" : "Create API key"}
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </section>

      <section className="uv-panel flex flex-col gap-3 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">Keys</h2>
        {keys.length === 0 ? (
          <p className="text-muted-foreground">No API keys yet.</p>
        ) : (
          <DataList
            listId="api-keys"
            label="Keys"
            columns={COLUMNS}
            cardsClassName="flex flex-col divide-y divide-border"
            rows={keys.map((k) => ({
              id: k.id,
              cells: {
                name: { v: k.name },
                key: { v: `${k.keyPrefix}…` },
                scopes: { v: k.scopes.join(", ") },
                status: { v: k.revokedAt ? "Revoked" : "Active" },
                used: { v: k.lastUsedAt ? formatDateTime(k.lastUsedAt) : "Never", sort: k.lastUsedAt ?? "" },
                created: { v: formatDateTime(k.createdAt), sort: k.createdAt },
                actions: {
                  v: null,
                  node: k.revokedAt ? undefined : (
                    <button type="button" className="uv-btn-ghost h-9" disabled={pending} onClick={() => revokeKey(k.id)}>
                      Revoke
                    </button>
                  ),
                },
              },
              card: (
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{k.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{k.keyPrefix}…</p>
                    <p className="text-xs text-muted-foreground">
                      scopes: {k.scopes.join(", ")}
                      {k.revokedAt ? ", revoked" : ""}
                      {k.lastUsedAt ? `, last used ${formatDateTime(k.lastUsedAt)}` : ", never used"}
                    </p>
                  </div>
                  {!k.revokedAt ? (
                    <button type="button" className="uv-btn-ghost h-9" disabled={pending} onClick={() => revokeKey(k.id)}>
                      Revoke
                    </button>
                  ) : null}
                </div>
              ),
            }))}
          />
        )}
      </section>
    </div>
  );
}
