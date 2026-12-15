"use client";

import { useCallback, useEffect, useState, useTransition } from "react";

type Tenant = {
  clinicId: string;
  name: string;
  slug: string;
  expiresAt: string | null;
  createdAt: string;
  owner: { id: string; email: string; name: string } | null;
  webhooks: { id: string; name: string; url: string; enabled: boolean }[];
  apiKeys: {
    id: string;
    keyPrefix: string;
    revokedAt: string | null;
    expiresAt: string | null;
  }[];
};

type CatcherEvent = {
  id: string;
  tenantKey: string | null;
  method: string;
  createdAt: string;
  body: unknown;
};

type CreatedTenant = {
  clinicId: string;
  clinicName: string;
  clinicSlug: string;
  ownerEmail: string;
  expiresAt: string | null;
  apiKeySecret: string | null;
  webhookSecret: string | null;
  webhookEndpointId: string | null;
  branchSlug: string;
};

export function SandboxManager() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [events, setEvents] = useState<CatcherEvent[]>([]);
  const [created, setCreated] = useState<CreatedTenant | null>(null);
  const [name, setName] = useState("Sandbox Clinic");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      setError(null);
      const [tRes, eRes] = await Promise.all([
        fetch("/api/v1/admin/sandbox/tenants", { credentials: "include" }),
        fetch("/api/v1/admin/sandbox/catcher?limit=30", {
          credentials: "include",
        }),
      ]);
      const tData = await tRes.json().catch(() => ({}));
      const eData = await eRes.json().catch(() => ({}));
      if (!tRes.ok) {
        setError(tData.message ?? "Failed to load sandbox tenants.");
        return;
      }
      setTenants(tData.tenants ?? []);
      if (eRes.ok) setEvents(eData.events ?? []);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function createTenant() {
    startTransition(async () => {
      setError(null);
      setCreated(null);
      const res = await fetch("/api/v1/admin/sandbox/tenants", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, ttlHours: 72 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to create sandbox tenant.");
        return;
      }
      setCreated(data.tenant ?? null);
      load();
    });
  }

  function wipeTenant(clinicId: string) {
    startTransition(async () => {
      setError(null);
      const res = await fetch(`/api/v1/admin/sandbox/tenants/${clinicId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to wipe sandbox tenant.");
        return;
      }
      load();
    });
  }

  return (
    <div className="flex flex-col gap-8">
      {created ? (
        <section className="uv-panel flex flex-col gap-2 border border-primary/30 p-6 text-sm">
          <p className="font-medium">Sandbox tenant created — copy secrets now.</p>
          <p>
            Clinic: {created.clinicName} ({created.clinicSlug})
          </p>
          <p>Owner email: {created.ownerEmail}</p>
          <p className="break-all font-mono text-xs">
            API key: {created.apiKeySecret}
          </p>
          <p className="break-all font-mono text-xs">
            Webhook secret: {created.webhookSecret}
          </p>
          <p className="text-muted-foreground">
            Catcher URL uses tenant={created.clinicSlug}. Expires{" "}
            {created.expiresAt ?? "n/a"}.
          </p>
        </section>
      ) : null}

      <section className="uv-panel flex flex-col gap-3 p-6">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Clinic name</span>
          <input
            className="uv-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={pending}
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          onClick={createTenant}
          disabled={pending}
        >
          Create sandbox tenant
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </section>

      <section className="uv-panel flex flex-col gap-3 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">Tenants</h2>
        {tenants.length === 0 ? (
          <p className="text-muted-foreground">No sandbox clinics yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {tenants.map((t) => (
              <li
                key={t.clinicId}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3"
              >
                <div>
                  <p className="font-medium">
                    {t.name}{" "}
                    <span className="font-mono text-xs text-muted-foreground">
                      /{t.slug}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    owner {t.owner?.email ?? "—"} · expires{" "}
                    {t.expiresAt ?? "n/a"} · keys {t.apiKeys.length} · webhooks{" "}
                    {t.webhooks.length}
                  </p>
                </div>
                <button
                  type="button"
                  className="uv-btn-ghost h-9"
                  onClick={() => wipeTenant(t.clinicId)}
                  disabled={pending}
                >
                  Wipe
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="uv-panel flex flex-col gap-3 p-6 text-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-medium">
            Webhook catcher inbox
          </h2>
          <button
            type="button"
            className="uv-btn-ghost h-9"
            onClick={load}
            disabled={pending}
          >
            Refresh
          </button>
        </div>
        <p className="text-muted-foreground">
          POST{" "}
          <code className="text-xs">/api/v1/sandbox/webhook-catcher?tenant=…</code>
        </p>
        {events.length === 0 ? (
          <p className="text-muted-foreground">No catcher events yet.</p>
        ) : (
          <ul className="flex max-h-96 flex-col gap-2 overflow-auto">
            {events.map((e) => (
              <li
                key={e.id}
                className="rounded-md border border-border/50 p-3 font-mono text-xs"
              >
                <p>
                  {e.createdAt} · {e.method} · tenant={e.tenantKey ?? "—"}
                </p>
                <pre className="mt-1 whitespace-pre-wrap break-all text-[11px] text-muted-foreground">
                  {JSON.stringify(e.body, null, 2)}
                </pre>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
