"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type PendingAssociationRow = {
  id: string;
  kind: "invite" | "request";
  title: string;
  subtitle: string;
  message: string | null;
  createdAt: string | Date;
};

/**
 * Dashboard card: inbound doctor↔clinic association actions with Accept / Reject.
 * `role=doctor` acts on clinic invites; `role=clinic` acts on doctor join requests.
 */
export function PendingAssociationInbox({
  role,
  initialItems,
  manageHref,
}: {
  role: "doctor" | "clinic";
  initialItems: PendingAssociationRow[];
  manageHref: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (items.length === 0) return null;

  const base =
    role === "doctor"
      ? "/api/v1/doctors/me/associations"
      : "/api/v1/clinics/me/associations";

  async function respond(id: string, action: "accept" | "reject") {
    setPendingId(id);
    setError(null);
    try {
      const res = await fetch(`${base}/${id}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: action === "accept" && role === "doctor" ? "{}" : undefined,
      });
      const json = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!res.ok) throw new Error(json.message ?? "Could not update request.");
      setItems((prev) => prev.filter((item) => item.id !== id));
      startTransition(() => router.refresh());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update request.");
    } finally {
      setPendingId(null);
    }
  }

  const heading =
    role === "doctor"
      ? "Clinic invites waiting for you"
      : "Doctor requests waiting for you";

  return (
    <section
      className="uv-panel flex flex-col gap-3 border-[color-mix(in_oklab,var(--db-brand,#0A4F4C)_28%,transparent)] bg-[color-mix(in_oklab,var(--db-brand-soft,#E7F1F0)_55%,white)] p-4 sm:p-5"
      aria-label={heading}
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{heading}</h2>
          <p className="text-sm text-muted-foreground">
            {role === "doctor"
              ? "A clinic invited you to practise at their branch. Accept to activate the link."
              : "A doctor asked to join one of your branches. Accept to activate the link."}
          </p>
        </div>
        <Link
          href={manageHref}
          className="text-sm font-medium text-[var(--db-brand-ink,#0A4F4C)] underline-offset-4 hover:underline"
        >
          Manage all
        </Link>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-3 rounded-[10px] border border-border/70 bg-white/80 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{item.title}</p>
              <p className="truncate text-sm text-muted-foreground">
                {item.subtitle}
              </p>
              {item.message ? (
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  “{item.message}”
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                className="uv-btn-primary h-9 px-4 text-sm"
                disabled={pendingId === item.id}
                onClick={() => void respond(item.id, "accept")}
              >
                Accept
              </button>
              <button
                type="button"
                className="uv-btn-secondary h-9 px-4 text-sm"
                disabled={pendingId === item.id}
                onClick={() => void respond(item.id, "reject")}
              >
                Reject
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
