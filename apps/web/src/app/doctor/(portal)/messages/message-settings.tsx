"use client";

import { useState } from "react";
import { Switch } from "@/components/engagement/notification-prefs-form";

type Settings = { enabled: boolean; windowDays: number; hours: string | null };

export function MessageSettingsForm({ initial }: { initial: Settings }) {
  const [s, setS] = useState(initial);
  const [hours, setHours] = useState(initial.hours ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save(patch: Partial<Settings>) {
    const next = { ...s, ...patch };
    setS(next);
    setState("saving");
    const res = await fetch("/api/v1/me/messages/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    setState(res?.ok ? "saved" : "error");
    if (!res?.ok) setS(s);
    else window.setTimeout(() => setState("idle"), 1500);
  }

  return (
    <section className="uv-panel flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
      <label className="flex items-center gap-3 text-sm font-medium">
        <Switch checked={s.enabled} label="Accept patient messages" onChange={(v) => void save({ enabled: v })} />
        Accept questions after a visit
      </label>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        For
        <select
          className="uv-input h-9 w-auto pr-8"
          value={s.windowDays}
          disabled={!s.enabled}
          onChange={(e) => void save({ windowDays: Number(e.target.value) })}
        >
          {[3, 5, 7, 10, 14, 21, 30].map((d) => (
            <option key={d} value={d}>
              {d} days
            </option>
          ))}
        </select>
      </label>
      <form
        className="flex min-w-64 flex-1 items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ hours: hours.trim() || null });
        }}
      >
        <input
          className="uv-input h-9 flex-1"
          value={hours}
          maxLength={120}
          disabled={!s.enabled}
          onChange={(e) => setHours(e.target.value)}
          placeholder="Note for patients, e.g. I reply between 6 and 8 pm"
          aria-label="Reply hours note"
        />
        <button type="submit" className="uv-btn-secondary h-9 px-3 text-sm" disabled={!s.enabled}>
          Save
        </button>
      </form>
      <span aria-live="polite" className="text-xs text-brand">
        {state === "saved" ? "Saved" : state === "error" ? "Could not save" : ""}
      </span>
    </section>
  );
}
