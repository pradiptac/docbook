"use client";

import { useCallback, useEffect, useState, useTransition } from "react";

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
  const [name, setName] = useState("HIS webhook");
  const [url, setUrl] = useState("https://");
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

  function createEndpoint() {
    startTransition(async () => {
      setError(null);
      setSecretOnce(null);
      const res = await fetch(basePath, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, url, events: ["*"] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to create webhook.");
        return;
      }
      setSecretOnce(data.secret ?? null);
      setName("HIS webhook");
      setUrl("https://");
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
            className="h-10 rounded-md border border-border bg-background px-3"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">HTTPS URL</span>
          <input
            className="h-10 rounded-md border border-border bg-background px-3"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          disabled={pending || name.trim().length < 2 || url.length < 12}
          onClick={createEndpoint}
        >
          {pending ? "Working…" : "Create webhook"}
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </section>

      <section className="uv-panel flex flex-col gap-3 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">Endpoints</h2>
        {endpoints.length === 0 ? (
          <p className="text-muted-foreground">No webhooks yet.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {endpoints.map((ep) => (
              <li
                key={ep.id}
                className="flex flex-col gap-2 border-b border-border/60 pb-3 last:border-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {ep.name}{" "}
                      <span className="text-xs text-muted-foreground">
                        {ep.enabled ? "enabled" : "disabled"}
                      </span>
                    </p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {ep.url}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      secret {ep.secretPrefix}… · events: {ep.events.join(", ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="uv-btn-ghost h-9"
                      disabled={pending}
                      onClick={() => sendTest(ep.id)}
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      className="uv-btn-ghost h-9"
                      disabled={pending}
                      onClick={() => loadDeliveries(ep.id)}
                    >
                      Deliveries
                    </button>
                    <button
                      type="button"
                      className="uv-btn-ghost h-9"
                      disabled={pending}
                      onClick={() => toggleEnabled(ep)}
                    >
                      {ep.enabled ? "Disable" : "Enable"}
                    </button>
                    <button
                      type="button"
                      className="uv-btn-ghost h-9"
                      disabled={pending}
                      onClick={() => removeEndpoint(ep.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selectedId ? (
        <section className="uv-panel flex flex-col gap-3 p-6 text-sm">
          <h2 className="font-heading text-lg font-medium">Recent deliveries</h2>
          {deliveries.length === 0 ? (
            <p className="text-muted-foreground">No deliveries yet.</p>
          ) : (
            <ul className="flex flex-col gap-2 font-mono text-xs">
              {deliveries.map((d) => (
                <li key={d.id}>
                  {d.event} · {d.status} · attempts {d.attempts}
                  {d.responseStatus != null ? ` · HTTP ${d.responseStatus}` : ""}
                  {d.lastError ? ` · ${d.lastError}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
