"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { Webhook } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const ENDPOINT_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "url", header: "URL" },
  { id: "status", header: "Status" },
  { id: "secret", header: "Secret" },
  { id: "events", header: "Events" },
  { id: "actions", header: "Actions", actions: true },
];

const DELIVERY_COLUMNS: DataListColumn[] = [
  { id: "when", header: "When" },
  { id: "event", header: "Event" },
  { id: "status", header: "Status" },
  { id: "attempts", header: "Attempts", align: "right" },
  { id: "http", header: "HTTP", align: "right" },
  { id: "error", header: "Error" },
];

type Endpoint = {
  id: string;
  name: string;
  url: string;
  secretPrefix: string;
  events: string[];
  enabled: boolean;
  createdAt: string;
};

type Delivery = {
  id: string;
  deliveryId: string;
  event: string;
  status: string;
  attempts: number;
  responseStatus: number | null;
  lastError: string | null;
  createdAt: string;
};

export function WebhooksManager({ basePath }: { basePath: string }) {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [secretOnce, setSecretOnce] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      setError(null);
      const res = await fetch(basePath, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to load webhooks.");
        return;
      }
      setEndpoints(data.endpoints ?? []);
    });
  }, [basePath]);

  useEffect(() => {
    load();
  }, [load]);

  function urlReady(value: string) {
    try {
      const parsed = new URL(value.trim());
      const host = parsed.hostname.toLowerCase();
      if (parsed.protocol !== "https:") return false;
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "::1" ||
        host.endsWith(".local") ||
        host.endsWith(".internal")
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  const canCreate =
    name.trim().length >= 2 && urlReady(url) && !pending;

  function createEndpoint() {
    startTransition(async () => {
      setError(null);
      setSecretOnce(null);
      if (!urlReady(url)) {
        setError("Enter a public https:// URL (localhost is not allowed).");
        return;
      }
      const res = await fetch(basePath, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          url: url.trim(),
          events: ["appointment.confirmed"],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.message ??
            data.issues?.[0]?.message ??
            "Failed to create webhook.",
        );
        return;
      }
      setSecretOnce(data.secret ?? null);
      setName("");
      setUrl("");
      load();
    });
  }

  function toggleEnabled(ep: Endpoint) {
    startTransition(async () => {
      setError(null);
      const res = await fetch(`${basePath}/${ep.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled: !ep.enabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to update webhook.");
        return;
      }
      load();
    });
  }

  function removeEndpoint(id: string) {
    startTransition(async () => {
      setError(null);
      const res = await fetch(`${basePath}/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to delete webhook.");
        return;
      }
      if (selectedId === id) {
        setSelectedId(null);
        setDeliveries([]);
      }
      load();
    });
  }

  function sendTest(id: string) {
    startTransition(async () => {
      setError(null);
      const res = await fetch(`${basePath}/${id}/test`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Test ping failed.");
        return;
      }
      await loadDeliveries(id);
    });
  }

  function loadDeliveries(id: string) {
    startTransition(async () => {
      setSelectedId(id);
      setError(null);
      const res = await fetch(`${basePath}/${id}/deliveries`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to load deliveries.");
        return;
      }
      setDeliveries(data.deliveries ?? []);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {secretOnce ? (
        <section className="uv-panel flex flex-col gap-2 border border-primary/30 p-6 text-sm">
          <h2 className="font-heading text-lg font-medium">
            Copy signing secret now
          </h2>
          <p className="text-muted-foreground">
            Use this to verify <code>X-Docbook-Signature</code>. Shown once.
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
        <h2 className="font-heading text-lg font-medium">Add endpoint</h2>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Name</span>
          <input
            className="h-10 min-h-11 rounded-md border border-border bg-background px-3"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. HIS appointments"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">HTTPS URL</span>
          <input
            className="h-10 min-h-11 rounded-md border border-border bg-background px-3"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://partner.example/webhooks/docbook"
            inputMode="url"
          />
          <span className="text-xs text-muted-foreground">
            Public https only — localhost and http are rejected.
          </span>
        </label>
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          disabled={!canCreate}
          onClick={createEndpoint}
          title={
            canCreate
              ? undefined
              : "Enter a name (2+ chars) and a public https URL"
          }
        >
          {pending ? "Working…" : "Create webhook"}
        </button>
        {!canCreate && url.trim().length > 0 && !urlReady(url) ? (
          <p className="text-sm text-muted-foreground">
            URL must be https:// on a public host.
          </p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </section>

      <section className="uv-panel flex flex-col gap-3 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">Endpoints</h2>
        {endpoints.length === 0 ? (
          <EmptyState art={false}
            icon={<Webhook aria-hidden />}
            title="No webhooks yet"
            description="Add an https endpoint above to receive booking events in your own systems."
          />
        ) : (
          <DataList
            listId="webhooks"
            label="Endpoints"
            columns={ENDPOINT_COLUMNS}
            cardsClassName="flex flex-col divide-y divide-border"
            rows={endpoints.map((ep) => {
              const buttons = (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="uv-btn-ghost h-9" disabled={pending} onClick={() => sendTest(ep.id)}>
                    Test
                  </button>
                  <button type="button" className="uv-btn-ghost h-9" disabled={pending} onClick={() => loadDeliveries(ep.id)}>
                    Deliveries
                  </button>
                  <button type="button" className="uv-btn-ghost h-9" disabled={pending} onClick={() => toggleEnabled(ep)}>
                    {ep.enabled ? "Disable" : "Enable"}
                  </button>
                  <button type="button" className="uv-btn-ghost h-9" disabled={pending} onClick={() => removeEndpoint(ep.id)}>
                    Delete
                  </button>
                </div>
              );
              return {
                id: ep.id,
                cells: {
                  name: { v: ep.name },
                  url: { v: ep.url },
                  status: { v: ep.enabled ? "Enabled" : "Disabled" },
                  secret: { v: `${ep.secretPrefix}…` },
                  events: { v: ep.events.join(", ") },
                  actions: { v: null, node: buttons },
                },
                card: (
                  <div className="flex flex-col gap-2 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">
                          {ep.name} <span className="text-xs text-muted-foreground">{ep.enabled ? "enabled" : "disabled"}</span>
                        </p>
                        <p className="break-all font-mono text-xs text-muted-foreground">{ep.url}</p>
                        <p className="text-xs text-muted-foreground">
                          secret {ep.secretPrefix}…, events: {ep.events.join(", ")}
                        </p>
                      </div>
                      {buttons}
                    </div>
                  </div>
                ),
              };
            })}
          />
        )}
      </section>

      {selectedId ? (
        <section className="uv-panel flex flex-col gap-3 p-6 text-sm">
          <h2 className="font-heading text-lg font-medium">Recent deliveries</h2>
          {deliveries.length === 0 ? (
            <p className="text-muted-foreground">No deliveries yet.</p>
          ) : (
            <DataList
              listId="webhook-deliveries"
              label="Recent deliveries"
              columns={DELIVERY_COLUMNS}
              rows={deliveries.map((d) => ({
                id: d.id,
                cells: {
                  when: { v: formatDateTime(d.createdAt), sort: d.createdAt },
                  event: { v: d.event },
                  status: { v: d.status },
                  attempts: { v: d.attempts },
                  http: { v: d.responseStatus },
                  error: { v: d.lastError },
                },
              }))}
            />
          )}
        </section>
      ) : null}
    </div>
  );
}
