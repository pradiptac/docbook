"use client";

import { useState } from "react";
import { HandHeart } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** Plan H1: a caregiver turns Simple mode on or off for the person they help. */
export function SimpleModeParentToggle({
  linkId,
  name,
  initial,
}: {
  linkId: string;
  name: string;
  initial: boolean;
}) {
  const t = useT();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function flip() {
    setBusy(true);
    setError(null);
    const res = await fetch(
      `/api/v1/me/caring/${encodeURIComponent(linkId)}/simple-mode`,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ on: !on }),
      },
    ).catch(() => null);
    setBusy(false);
    if (res?.ok) setOn(!on);
    else setError("Could not save. Try again.");
  }
  return (
    <div className="flex flex-col gap-1">
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-mint-soft text-hue-mint">
          <HandHeart className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="block font-medium">
            {t("engage.sForParent", { name })}
          </span>
          <span className="block text-xs text-muted-foreground">
            {t("engage.sForParentHint")}
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={t("engage.sForParent", { name })}
          disabled={busy}
          onClick={() => void flip()}
          className={cn(
            "relative h-6 w-11 shrink-0 rounded-full transition-colors",
            on ? "bg-brand" : "bg-muted-foreground/30",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 left-0 size-5 rounded-full bg-white shadow transition-transform",
              on ? "translate-x-[22px]" : "translate-x-0.5",
            )}
          />
        </button>
      </label>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
