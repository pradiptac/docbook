"use client";

import { useEffect, useState } from "react";
import { Award, FileText, Plus, Undo2 } from "lucide-react";
import type { CertificateDto } from "@docbook/business-logic";
import { formatDateKey } from "@/lib/format-ist";
import { DateField } from "@/components/forms/date-field";
import { askConfirm } from "@/components/ui/ask";

function istToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
}

function addDays(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Issue sick-leave or fitness certificates for this visit, and list the ones issued. */
export function CertificatePanel({
  appointmentId,
  enabled,
  diagnosis,
}: {
  appointmentId: string;
  enabled: boolean;
  diagnosis: string;
}) {
  const [items, setItems] = useState<CertificateDto[]>([]);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"SICK_LEAVE" | "FITNESS">("SICK_LEAVE");
  const [restFrom, setRestFrom] = useState(istToday);
  const [restTo, setRestTo] = useState(() => addDays(istToday(), 2));
  const [fitFrom, setFitFrom] = useState(istToday);
  const [dx, setDx] = useState(diagnosis);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch(
      `/api/v1/doctors/me/certificates?appointmentId=${encodeURIComponent(appointmentId)}`,
    )
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: CertificateDto[]) => {
        if (live) setItems(Array.isArray(rows) ? rows : []);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [appointmentId]);

  async function issue() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/certificates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appointmentId,
          kind,
          ...(kind === "SICK_LEAVE" ? { restFrom, restTo } : { fitFrom }),
          diagnosis: dx,
          remarks,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(j.message ?? "Could not issue the certificate.");
      setItems((cur) => [j as CertificateDto, ...cur]);
      setOpen(false);
      setRemarks("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not issue the certificate.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(id: string) {
    if (
      !(await askConfirm(
        "Withdraw this certificate? Its QR code will show it as withdrawn.",
          { confirmLabel: "Withdraw", destructive: true },
      ))
    )
      return;
    const res = await fetch(`/api/v1/doctors/me/certificates/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const j = (await res.json()) as CertificateDto;
      setItems((cur) => cur.map((c) => (c.id === id ? j : c)));
    }
  }

  const days =
    kind === "SICK_LEAVE" && restFrom && restTo && restTo >= restFrom
      ? Math.round(
          (new Date(restTo).getTime() - new Date(restFrom).getTime()) /
            86400_000,
        ) + 1
      : null;

  return (
    <section className="uv-panel flex flex-col gap-3 p-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
            <Award className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Medical certificate</h2>
            <p className="text-xs text-muted-foreground">
              Sick leave or fitness, signed on your letterhead with a QR code.
            </p>
          </div>
        </div>
        {!open ? (
          <button
            type="button"
            className="uv-btn-secondary h-9 text-sm"
            disabled={!enabled}
            title={enabled ? undefined : "Start the consultation first"}
            onClick={() => {
              setDx((cur) => cur || diagnosis);
              setOpen(true);
            }}
          >
            <Plus className="size-4" aria-hidden />
            New certificate
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Type
              <select
                className="uv-input h-9 w-auto text-sm"
                value={kind}
                onChange={(e) =>
                  setKind(e.target.value as "SICK_LEAVE" | "FITNESS")
                }
              >
                <option value="SICK_LEAVE">Sick leave</option>
                <option value="FITNESS">Fit to resume</option>
              </select>
            </label>
            {kind === "SICK_LEAVE" ? (
              <>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Rest from
                  <DateField
                    value={restFrom}
                    onChange={setRestFrom}
                    aria-label="Rest from"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Rest until
                  <DateField
                    value={restTo}
                    min={restFrom}
                    onChange={setRestTo}
                    aria-label="Rest until"
                  />
                </label>
                {days ? (
                  <span className="self-end pb-2 text-xs font-medium text-hue-lavender tabular-nums">
                    {days} day{days === 1 ? "" : "s"}
                  </span>
                ) : null}
              </>
            ) : (
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Fit to resume from
                <DateField
                  value={fitFrom}
                  onChange={setFitFrom}
                  aria-label="Fit to resume from"
                />
              </label>
            )}
          </div>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Diagnosis (printed)
            <input
              className="uv-input h-9 text-sm"
              value={dx}
              maxLength={200}
              onChange={(e) => setDx(e.target.value)}
              placeholder="Optional"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Remarks
            <input
              className="uv-input h-9 text-sm"
              value={remarks}
              maxLength={500}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="For example: light duty for a week"
            />
          </label>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="uv-btn-primary h-9 text-sm"
              disabled={busy}
              onClick={() => void issue()}
            >
              <Award className="size-4" aria-hidden />
              {busy ? "Signing…" : "Sign and send"}
            </button>
            <button
              type="button"
              className="uv-btn-ghost h-9 text-sm"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {items.length ? (
        <ul className="flex flex-col gap-1.5">
          {items.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm"
            >
              <span className="min-w-0">
                <span className="font-medium">{c.title}</span>{" "}
                <span className="text-muted-foreground tabular-nums">
                  {c.certNumber}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {c.restFrom && c.restTo
                    ? `Rest ${formatDateKey(c.restFrom)} to ${formatDateKey(c.restTo)} · ${c.days} day${c.days === 1 ? "" : "s"}`
                    : c.fitFrom
                      ? `Fit from ${formatDateKey(c.fitFrom)}`
                      : ""}
                  {c.revokedAt ? " · Withdrawn" : ""}
                </span>
              </span>
              <span className="flex gap-1.5">
                <a
                  href={`/api/v1/certificates/${c.id}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="uv-btn-secondary h-8 px-2.5 text-xs"
                >
                  <FileText className="size-3.5" aria-hidden />
                  PDF
                </a>
                {c.revokedAt ? null : (
                  <button
                    type="button"
                    className="uv-btn-ghost h-8 px-2.5 text-xs"
                    onClick={() => void withdraw(c.id)}
                  >
                    <Undo2 className="size-3.5" aria-hidden />
                    Withdraw
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
