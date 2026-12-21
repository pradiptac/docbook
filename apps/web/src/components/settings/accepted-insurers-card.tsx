"use client";

import { useMemo, useState } from "react";
import { Check, Search, ShieldCheck } from "lucide-react";
import { HUE_BAR, HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

export type InsurerChoice = { id: string; name: string; kind: "insurer" | "tpa" | "government" };

const GROUPS = [
  { kind: "insurer", label: "Insurers", hue: "sky" },
  { kind: "tpa", label: "TPAs", hue: "lavender" },
  { kind: "government", label: "Government schemes", hue: "mint" },
] as const;

/** "Insurance accepted" multi-select for doctor and clinic settings. */
export function AcceptedInsurersCard({
  endpoint,
  insurers,
  initialIds,
  readOnly = false,
  who = "you",
}: {
  endpoint: string;
  insurers: InsurerChoice[];
  initialIds: string[];
  readOnly?: boolean;
  who?: "you" | "clinic";
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialIds));
  const [saved, setSaved] = useState<string>(() => [...initialIds].sort().join(","));
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const needle = q.trim().toLowerCase();
  const groups = useMemo(
    () =>
      GROUPS.map((g) => ({
        ...g,
        items: insurers.filter((i) => i.kind === g.kind && (!needle || i.name.toLowerCase().includes(needle))),
      })).filter((g) => g.items.length),
    [insurers, needle],
  );
  const dirty = [...selected].sort().join(",") !== saved;

  function toggle(id: string) {
    setMessage(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ insurerIds: [...selected] }),
      });
      const body = (await res.json().catch(() => null)) as { insurerIds?: string[]; message?: string } | null;
      if (!res.ok) {
        setMessage({ ok: false, text: body?.message ?? "Could not save. Please try again." });
        return;
      }
      const ids = body?.insurerIds ?? [...selected];
      setSelected(new Set(ids));
      setSaved([...ids].sort().join(","));
      setMessage({ ok: true, text: "Saved. Patients see this on your public page and in search." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="uv-panel flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-xl", HUE_TILE.mint)}>
          <ShieldCheck className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground">Insurance accepted</h3>
          <p className="text-sm text-muted-foreground">
            {who === "clinic"
              ? "Tick the insurers, TPAs and schemes your clinic accepts. Doctors working here show them too."
              : "Tick the insurers, TPAs and schemes you accept. Clinics you work with may add their own."}
          </p>
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
          {selected.size} selected
        </span>
      </div>

      <label className="relative block">
        <span className="sr-only">Search insurers</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search insurers"
          className="uv-input h-10 w-full pl-9 text-sm"
        />
      </label>

      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">No insurers match that search.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((g) => (
            <fieldset key={g.kind} className="flex flex-col gap-2">
              <legend className="mb-1 flex items-center gap-2 text-sm font-semibold text-foreground">
                <span className={cn("size-2 rounded-full", HUE_BAR[g.hue])} aria-hidden />
                {g.label}
              </legend>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((i) => {
                  const on = selected.has(i.id);
                  return (
                    <label
                      key={i.id}
                      className={cn(
                        "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-sm transition-colors",
                        on ? cn("border-transparent", HUE_TILE[g.hue]) : "border-border bg-card text-foreground hover:bg-muted",
                        readOnly && "cursor-default",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        disabled={readOnly}
                        onChange={() => toggle(i.id)}
                      />
                      <span
                        className={cn(
                          "inline-flex size-4 shrink-0 items-center justify-center rounded border",
                          on ? "border-current" : "border-border",
                        )}
                        aria-hidden
                      >
                        {on ? <Check className="size-3" /> : null}
                      </span>
                      <span className="truncate">{i.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      )}

      {readOnly ? (
        <p className="text-xs text-muted-foreground">Only the clinic owner can change this list.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="uv-btn-primary h-10 px-4 text-sm" disabled={!dirty || saving} onClick={() => void save()}>
            {saving ? "Saving…" : "Save"}
          </button>
          {message ? (
            <p role="status" className={cn("text-sm", message.ok ? "text-hue-mint" : "text-destructive")}>
              {message.text}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
