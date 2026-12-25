"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HandHeart, Type } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import {
  applySimpleMode,
  applyTextSize,
  readTextSize,
  type TextSize,
} from "@/lib/text-size";

const SIZES: {
  id: TextSize;
  key: "engage.sNormal" | "engage.sLarge" | "engage.sLarger";
  px: string;
}[] = [
  { id: "normal", key: "engage.sNormal", px: "text-sm" },
  { id: "large", key: "engage.sLarge", px: "text-base" },
  { id: "larger", key: "engage.sLarger", px: "text-lg" },
];

/** Plan H1: the Simple mode switch (account) and the text size (this device). */
export function SimpleModeSettings({
  initialOn,
  by,
}: {
  initialOn: boolean;
  by: "self" | "caregiver" | null;
}) {
  const t = useT();
  const router = useRouter();
  const [on, setOn] = useState(initialOn);
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState<TextSize | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setSize(readTextSize()), 0);
    return () => clearTimeout(id);
  }, []);

  async function flip() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/me/simple-mode", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ on: !on }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError("Could not save. Try again.");
      return;
    }
    applySimpleMode(!on);
    setOn(!on);
    router.refresh();
  }

  const shown: TextSize = size ?? (on ? "large" : "normal");

  return (
    <section
      id="simple"
      className="uv-fade-up-delay uv-panel flex scroll-mt-24 flex-col gap-4 p-4"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
          <HandHeart className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-lg font-semibold">
            {t("engage.sTitle")}
          </p>
          <p className="text-sm text-muted-foreground">{t("engage.sHint")}</p>
          {on && by === "caregiver" ? (
            <p className="mt-1 text-xs text-hue-lavender">
              {t("engage.sByHelper")}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={t("engage.sTitle")}
          disabled={busy}
          onClick={() => void flip()}
          className={cn(
            "relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors",
            on ? "bg-brand" : "bg-muted-foreground/30",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 left-0 size-6 rounded-full bg-white shadow transition-transform",
              on ? "translate-x-[22px]" : "translate-x-0.5",
            )}
          />
        </button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
            <Type className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-medium">{t("engage.sTextSize")}</p>
            <p className="text-xs text-muted-foreground">
              {t("engage.sTextHint")}
            </p>
          </div>
        </div>
        <div
          role="radiogroup"
          aria-label={t("engage.sTextSize")}
          className="grid grid-cols-3 gap-2"
        >
          {SIZES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={shown === s.id}
              onClick={() => {
                applyTextSize(s.id);
                setSize(s.id);
              }}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center rounded-xl border px-2 py-2 transition-colors",
                shown === s.id
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-border hover:bg-muted",
              )}
            >
              <span className={cn("font-semibold leading-none", s.px)}>Aa</span>
              <span className="mt-1 text-xs">{t(s.key)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
