"use client";

import { useState } from "react";
import { Frown, Meh, Smile } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

const OPTIONS = [
  { key: "better", icon: Smile },
  { key: "same", icon: Meh },
  { key: "worse", icon: Frown },
] as const;

/** "How are you feeling?" after the visit. "Worse" tells the doctor. */
export function FeelingCheck({ appointmentId, initial }: { appointmentId: string; initial: string | null }) {
  const t = useT();
  const [value, setValue] = useState(initial);

  async function answer(feeling: string) {
    setValue(feeling);
    await fetch(`/api/v1/me/visits/${appointmentId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ feeling }),
    }).catch(() => null);
  }

  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <h2 className="text-base font-semibold">{t("engage.feelQuestion")}</h2>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map(({ key, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => void answer(key)}
            className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-3 text-sm font-medium transition-all ${
              value === key ? "db-pop-in border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground hover:border-brand/40 hover:text-foreground"
            }`}
          >
            <Icon className="size-6" aria-hidden />
            {t(`engage.feel_${key}`)}
          </button>
        ))}
      </div>
      {value ? (
        <p className="text-sm text-muted-foreground">
          {value === "worse" ? t("engage.feelWorseThanks") : t("engage.feelThanks")}
        </p>
      ) : null}
    </section>
  );
}
