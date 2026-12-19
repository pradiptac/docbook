"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";

type Linkable = {
  id: string;
  startsAt: string;
  doctor: { slug: string; displayName: string | null };
  clinic: { name: string; slug: string } | null;
};

type CareContext = {
  id: string;
  referenceNumber: string;
  display: string;
  status: string;
  linkedAt: string | null;
};

type Consent = {
  id: string;
  purpose: string;
  status: string;
  scope: unknown;
  grantedAt: string | null;
  revokedAt: string | null;
};

type AbdmData = { contexts: CareContext[]; linkable: Linkable[]; consents: Consent[] };

async function fetchAbdm(): Promise<AbdmData | null> {
  try {
    const [cc, link, cons] = await Promise.all([
      fetch("/api/v1/patients/me/abdm/care-contexts"),
      fetch("/api/v1/patients/me/abdm/care-contexts?linkable=1"),
      fetch("/api/v1/patients/me/abdm/consents"),
    ]);
    if (!cc.ok || !link.ok || !cons.ok) return null;
    const [c, l, k] = (await Promise.all([cc.json(), link.json(), cons.json()])) as [
      { results?: CareContext[] },
      { results?: Linkable[] },
      { results?: Consent[] },
    ];
    return { contexts: c.results ?? [], linkable: l.results ?? [], consents: k.results ?? [] };
  } catch {
    return null;
  }
}

export function AbdmExtensions({ abhaVerified }: { abhaVerified: boolean }) {
  const router = useRouter();
  const [linkable, setLinkable] = useState<Linkable[]>([]);
  const [contexts, setContexts] = useState<CareContext[]>([]);
  const [consents, setConsents] = useState<Consent[]>([]);
  const [purpose, setPurpose] = useState("Self access to prescriptions");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const apply = useCallback((d: AbdmData | null) => {
    if (!d) {
      setError("Could not load ABDM extensions.");
      return;
    }
    setError(null);
    setContexts(d.contexts);
    setLinkable(d.linkable);
    setConsents(d.consents);
  }, []);

  const load = useCallback(async () => {
    if (abhaVerified) apply(await fetchAbdm());
  }, [abhaVerified, apply]);

  useEffect(() => {
    if (!abhaVerified) return;
    let alive = true;
    void fetchAbdm().then((d) => {
      if (alive) apply(d);
    });
    return () => {
      alive = false;
    };
  }, [abhaVerified, apply]);

  if (!abhaVerified) {
    return (
      <p className="text-sm text-muted-foreground">
        Verify ABHA above to link care contexts and manage consent stubs.
      </p>
    );
  }

  async function linkVisit(appointmentId: string) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/patients/me/abdm/care-contexts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointmentId }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Could not link care context.");
        return;
      }
      await load();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function grantConsent(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/patients/me/abdm/consents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          purpose,
          scope: ["Prescription", "OPConsultation"],
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Could not grant consent.");
        return;
      }
      setPurpose("Self access to prescriptions");
      await load();
    } finally {
      setPending(false);
    }
  }

  async function revoke(id: string) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/patients/me/abdm/consents/${encodeURIComponent(id)}/revoke`,
        { method: "POST" },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Could not revoke consent.");
        return;
      }
      await load();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-medium">Care contexts</h2>
        <p className="text-sm text-muted-foreground">
          Link completed visits as local care-context stubs (console / sandbox
          shape — no FHIR HIP exchange yet).
        </p>
        {linkable.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No completed visits available to link.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {linkable.map((a) => (
              <li
                key={a.id}
                className="uv-panel flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
              >
                <span>
                  {a.doctor.displayName ?? a.doctor.slug}
                  {a.clinic ? `, ${a.clinic.name}` : ""} ·{" "}
                  {new Date(a.startsAt).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}
                </span>
                <button
                  type="button"
                  className="uv-btn-secondary h-9 text-sm"
                  disabled={pending}
                  onClick={() => void linkVisit(a.id)}
                >
                  Link to ABHA
                </button>
              </li>
            ))}
          </ul>
        )}
        {contexts.length > 0 ? (
          <ul className="flex flex-col gap-2 pt-2">
            {contexts.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="min-w-0 flex-1">
                  <span className="text-foreground">{c.display}</span>
                  <span className="ml-1.5 font-mono text-xs">{c.referenceNumber}</span>
                </span>
                <StatusBadge status={c.status} />
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-medium">Consent artefacts</h2>
        <p className="text-sm text-muted-foreground">
          Local consent stubs until HIU flows are wired.
        </p>
        <form
          onSubmit={(e) => void grantConsent(e)}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <label className="flex flex-1 flex-col gap-1 text-sm">
            Purpose
            <input
              className="uv-input h-10"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              required
            />
          </label>
          <button
            type="submit"
            className="uv-btn-primary h-10"
            disabled={pending}
          >
            Grant consent
          </button>
        </form>
        <ul className="flex flex-col gap-2">
          {consents.length === 0 ? (
            <li className="text-sm text-muted-foreground">No consents yet.</li>
          ) : (
            consents.map((c) => (
              <li
                key={c.id}
                className="uv-panel flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="truncate">{c.purpose}</span>
                  <StatusBadge status={c.status} />
                </span>
                {c.status !== "REVOKED" ? (
                  <button
                    type="button"
                    className="uv-btn-ghost h-9 text-sm"
                    disabled={pending}
                    onClick={() => void revoke(c.id)}
                  >
                    Revoke
                  </button>
                ) : null}
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
