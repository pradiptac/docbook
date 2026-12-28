"use client";

import { useState } from "react";
import { FileLock2, Share2 } from "lucide-react";
import type { TourismConsentWithOpenings } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { ConsentList } from "./consent-list";
import { TourismCard } from "./parts";
import { ShareForm, type SharePreset } from "./share-form";

/** Record sharing on the patient's own trip request. */
export function SharingCard({
  caseId,
  consents,
  canShare,
  presets,
  textVersion,
}: {
  caseId: string;
  consents: TourismConsentWithOpenings[];
  canShare: boolean;
  presets: SharePreset[];
  textVersion: string;
}) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState(false);
  const live = consents.filter((g) => g.state === "active" || g.state === "on_hold");
  const past = consents.filter((g) => g.state === "ended" || g.state === "stopped");
  return (
    <TourismCard
      icon={FileLock2}
      hue="teal"
      title={t("tourism.consent.title")}
      hint={t("tourism.consent.hint")}
    >
      <p aria-live="polite" className="text-sm text-success empty:hidden">
        {done ? t("tourism.consent.done") : null}
      </p>
      {canShare && !adding ? (
        <button
          type="button"
          className="uv-btn-primary h-9 w-fit gap-1.5 px-3.5 text-sm max-md:min-h-11"
          onClick={() => {
            setAdding(true);
            setDone(false);
          }}
        >
          <Share2 className="size-4" aria-hidden />
          {t("tourism.consent.add")}
        </button>
      ) : null}
      {canShare && adding ? (
        <ShareForm
          caseId={caseId}
          presets={presets}
          textVersion={textVersion}
          onClose={(shared) => {
            setAdding(false);
            setDone(shared);
          }}
        />
      ) : null}
      {live.length ? <ConsentList consents={live} /> : adding ? null : <p className="text-sm text-muted-foreground">{t("tourism.consent.empty")}</p>}
      {past.length ? (
        <details className="border-t border-border pt-3">
          <summary className="cursor-pointer text-sm font-medium max-md:py-2">
            {t("tourism.consent.past")} ({past.length})
          </summary>
          <div className="pt-3">
            <ConsentList consents={past} />
          </div>
        </details>
      ) : null}
    </TourismCard>
  );
}
