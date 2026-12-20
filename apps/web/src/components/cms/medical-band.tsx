"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { BODY_SPOTS, EQUIPMENT_SPOTS, MedicalSpot, type MedicalSpotName } from "@/components/illustrations/medical-spots";
import { cn } from "@/lib/utils";

function Row({ names, reverse, paused }: { names: readonly MedicalSpotName[]; reverse?: boolean; paused: boolean }) {
  // Two copies side by side; the track moves by exactly one copy.
  return (
    <div className="db-band-mask overflow-hidden">
      <ul
        className={cn("db-band-track flex w-max gap-4", reverse && "db-band-reverse", paused && "db-band-paused")}
      >
        {[...names, ...names].map((n, i) => (
          <li key={i} aria-hidden={i >= names.length || undefined}>
            <MedicalSpot name={n} className="size-16 sm:size-20" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Two slow rows of test equipment and body parts; hover, focus or the button pause them. */
export function MedicalBand({ rows }: { rows: "both" | "equipment" | "body" }) {
  const t = useT();
  const [paused, setPaused] = useState(false);
  return (
    <div className="group/band relative flex flex-col gap-4">
      {rows !== "body" ? <Row names={EQUIPMENT_SPOTS} paused={paused} /> : null}
      {rows !== "equipment" ? <Row names={BODY_SPOTS} reverse paused={paused} /> : null}
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? t("home.playTicker") : t("home.pauseTicker")}
        className="db-band-toggle mx-auto inline-flex size-9 items-center justify-center rounded-full text-[var(--cms-muted)] transition-colors hover:text-[var(--cms-ink)]"
      >
        {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
      </button>
    </div>
  );
}
