"use client";

import { useState } from "react";
import { AudioLines } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";
import { formatDateKey } from "@/lib/format-ist";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** Plan G3: the doctor's voice message on the patient's visit page. */
export function VoiceMessageCard({
  appointmentId,
  doctorName,
  voice,
}: {
  appointmentId: string;
  doctorName: string;
  voice: {
    durationSec: number;
    heardAt: string | null;
    createdAt: string;
    date: string;
  };
}) {
  const { t } = useLocale();
  const [heard, setHeard] = useState(!!voice.heardAt);

  function onPlay() {
    if (heard) return;
    setHeard(true);
    fetch(`/api/v1/me/visit-voice/${appointmentId}/heard`, {
      method: "POST",
    }).catch(() => undefined);
  }

  const secs = voice.durationSec;
  const length = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <section
      id="voice"
      className="uv-panel flex flex-col gap-3 p-4"
      aria-labelledby="visit-voice-h"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            HUE_TILE.lavender,
          )}
        >
          <AudioLines className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2
            id="visit-voice-h"
            className="flex flex-wrap items-center gap-2 text-base font-semibold"
          >
            {t("engage.vmTitle", { name: doctorName })}
            {!heard ? (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium",
                  HUE_TILE.peach,
                )}
              >
                {t("engage.vmNew")}
              </span>
            ) : null}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("engage.vmHint")} ·{" "}
            <span className="tabular-nums">{length}</span> ·{" "}
            {formatDateKey(voice.date)}
          </p>
        </div>
      </div>
      <audio
        controls
        preload="none"
        onPlay={onPlay}
        src={`/api/v1/visits/${appointmentId}/voice?v=${encodeURIComponent(voice.createdAt)}`}
        className="h-10 w-full"
      />
    </section>
  );
}
