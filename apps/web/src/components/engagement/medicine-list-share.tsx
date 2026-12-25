"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2, Share2, X } from "lucide-react";
import { formatDate } from "@/lib/format-ist";

/** Plan E3: a link to the current medicine list and allergies, for a pharmacist or a new doctor. */

type Person = { key: string; name: string };
type Link = {
  id: string;
  kind?: string;
  personKey: string;
  personName: string;
  label: string | null;
  expiresAt: string;
  viewCount: number;
  state: "active" | "expired" | "revoked";
};

const EXPIRY = [
  { value: "24h", label: "24 hours" },
  { value: "3d", label: "3 days" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
];

export function MedicineListShare({ people }: { people: Person[] }) {
  const [links, setLinks] = useState<Link[] | null>(null);
  const [member, setMember] = useState(people[0]?.key ?? "self");
  const [expiry, setExpiry] = useState("7d");
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/me/share-links", {
      cache: "no-store",
    }).catch(() => null);
    if (!res?.ok) return null;
    const j = (await res.json()) as { results: Link[] };
    return j.results.filter(
      (l) => l.kind === "medicines" && l.state === "active",
    );
  }

  useEffect(() => {
    let live = true;
    void load().then((l) => {
      if (live && l) setLinks(l);
    });
    return () => {
      live = false;
    };
  }, []);

  async function create() {
    setBusy(true);
    setError(null);
    setCopied(false);
    const res = await fetch("/api/v1/me/share-links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        member,
        expiry,
        kind: "medicines",
        label: "Medicine list",
      }),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(j?.message ?? "Could not make the link. Please try again.");
      return;
    }
    setFresh(`${window.location.origin}/share/medicines/${j.token}`);
    const l = await load();
    if (l) setLinks(l);
  }

  async function revoke(id: string) {
    const res = await fetch(`/api/v1/me/share-links/${id}`, {
      method: "DELETE",
    }).catch(() => null);
    if (res?.ok) setLinks((ls) => (ls ?? []).filter((l) => l.id !== id));
  }

  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 sm:p-5"
      aria-labelledby="medshare-h"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
          <Share2 className="size-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id="medshare-h" className="text-base font-semibold">
            Share your medicine list
          </h2>
          <p className="text-xs text-muted-foreground">
            A link that shows only current medicines and allergies, for a
            pharmacist, a new doctor or a family member. It stops working when
            it expires or when you turn it off.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        {people.length > 1 ? (
          <label className="flex flex-col gap-1 text-xs font-medium">
            For
            <select
              className="uv-input h-9 text-sm font-normal"
              value={member}
              onChange={(e) => setMember(e.target.value)}
            >
              {people.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="flex flex-col gap-1 text-xs font-medium">
          Works for
          <select
            className="uv-input h-9 text-sm font-normal"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
          >
            {EXPIRY.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="uv-btn-primary h-9 px-4 text-sm"
          onClick={() => void create()}
          disabled={busy}
        >
          <Link2 className="size-4" aria-hidden />
          {busy ? "Making…" : "Make link"}
        </button>
      </div>

      {fresh ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-hue-mint-soft p-2.5">
          <input
            readOnly
            value={fresh}
            className="uv-input h-9 min-w-0 flex-1 bg-background text-xs"
            aria-label="Your new link"
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="uv-btn-secondary h-9 px-3 text-sm"
            onClick={async () => {
              await navigator.clipboard.writeText(fresh).catch(() => null);
              setCopied(true);
            }}
          >
            {copied ? (
              <Check className="size-4 text-hue-mint" aria-hidden />
            ) : (
              <Copy className="size-4" aria-hidden />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
          <a
            className="uv-btn-secondary h-9 px-3 text-sm"
            href={`https://wa.me/?text=${encodeURIComponent(`My current medicines and allergies: ${fresh}`)}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
        </div>
      ) : null}

      {links?.length ? (
        <ul className="flex flex-col gap-1.5">
          {links.map((l) => (
            <li
              key={l.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border px-3 py-2 text-sm"
            >
              <Link2 className="size-4 shrink-0 text-hue-sky" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{l.personName}</span>
                <span className="text-xs text-muted-foreground">
                  {" "}
                  · until {formatDate(l.expiresAt)} · opened {l.viewCount}{" "}
                  {l.viewCount === 1 ? "time" : "times"}
                </span>
              </span>
              <button
                type="button"
                className="uv-btn-ghost h-8 px-2 text-xs"
                onClick={() => void revoke(l.id)}
              >
                <X className="size-3.5" aria-hidden />
                Turn off
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
