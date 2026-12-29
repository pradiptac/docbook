"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "client", header: "Client ID" },
  { id: "secret", header: "Secret" },
  { id: "scopes", header: "Scopes" },
  { id: "status", header: "Status" },
  { id: "actions", header: "Actions", actions: true },
];

type ClientRow = {
  id: string;
  name: string;
  clientId: string;
  clientSecretPrefix: string;
  scopes: string[];
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export function OauthClientsManager({ listPath }: { listPath: string }) {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [name, setName] = useState("");
  const [secretOnce, setSecretOnce] = useState<{
    clientId: string;
    clientSecret: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      setError(null);
      const res = await fetch(listPath, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to load OAuth clients.");
        return;
      }
      setClients(data.clients ?? []);
    });
  }, [listPath]);

  useEffect(() => {
    load();
  }, [load]);

  function createClient() {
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
        setError(data.message ?? "Failed to create OAuth client.");
        return;
      }
      setSecretOnce({
        clientId: data.client?.clientId ?? "",
        clientSecret: data.clientSecret ?? "",
      });
      setName("");
      load();
    });
  }

  function revokeClient(id: string) {
    startTransition(async () => {
      setError(null);
      const res = await fetch(`${listPath}/${id}/revoke`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to revoke OAuth client.");
        return;
      }
      load();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {secretOnce ? (
        <section className="uv-panel flex flex-col gap-2 border border-primary/30 p-6 text-sm">
          <p className="font-medium text-foreground">
            Copy these credentials now — the secret is shown once.
          </p>
          <p className="break-all font-mono text-xs">
            client_id: {secretOnce.clientId}
          </p>
          <p className="break-all font-mono text-xs">
            client_secret: {secretOnce.clientSecret}
          </p>
          <p className="text-muted-foreground">
            Exchange at{" "}
            <code className="text-xs">POST /api/v1/oauth/token</code> with{" "}
            <code className="text-xs">grant_type=client_credentials</code>.
          </p>
        </section>
      ) : null}

      <section className="uv-panel flex flex-col gap-3 p-6">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Client name</span>
          <input
            className="uv-input min-h-11"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={pending}
            placeholder="e.g. Partner HIS"
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Default scope is appointments:read.
        </p>
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          onClick={createClient}
          disabled={pending || name.trim().length < 2}
          title={
            name.trim().length < 2
              ? "Enter a name with at least 2 characters"
              : undefined
          }
        >
          Create OAuth client
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </section>

      <section className="uv-panel flex flex-col gap-3 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">Clients</h2>
        {clients.length === 0 ? (
          <p className="text-muted-foreground">No OAuth clients yet.</p>
        ) : (
          <DataList
            listId="oauth-clients"
            label="Clients"
            columns={COLUMNS}
            cardsClassName="flex flex-col divide-y divide-border"
            rows={clients.map((c) => ({
              id: c.id,
              cells: {
                name: { v: c.name },
                client: { v: c.clientId },
                secret: { v: `${c.clientSecretPrefix}…` },
                scopes: { v: c.scopes.join(", ") },
                status: { v: c.revokedAt ? "Revoked" : "Active" },
                actions: {
                  v: null,
                  node: c.revokedAt ? undefined : (
                    <button type="button" className="uv-btn-ghost h-9" disabled={pending} onClick={() => revokeClient(c.id)}>
                      Revoke
                    </button>
                  ),
                },
              },
              card: (
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{c.clientId}</p>
                    <p className="text-xs text-muted-foreground">
                      secret {c.clientSecretPrefix}…, scopes {c.scopes.join(", ")}
                      {c.revokedAt ? ", revoked" : ""}
                    </p>
                  </div>
                  {!c.revokedAt ? (
                    <button type="button" className="uv-btn-ghost h-9" onClick={() => revokeClient(c.id)} disabled={pending}>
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
