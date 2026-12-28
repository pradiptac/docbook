"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CirclePause, CirclePlay, CircleX } from "lucide-react";
import type { TourismStatus } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { rupees } from "@/components/offers/money";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { callTourism } from "./parts";

/** Pause, resume or cancel, as far as the lifecycle allows it now. */
export function TripActions({
  caseId,
  next,
  resumeTo,
  feeBackPaise,
}: {
  caseId: string;
  next: TourismStatus[];
  resumeTo: TourismStatus | null;
  /** What comes back of a paid coordination fee on cancelling now. Null: none was paid. */
  feeBackPaise: number | null;
}) {
  const t = useT();
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function move(to: TourismStatus, kind: "pause" | "resume" | "cancel") {
    const ok = await confirm({
      title: t(`tourism.${kind}Title`),
      description: [
        t(`tourism.${kind}Body`),
        kind === "cancel" && feeBackPaise !== null
          ? feeBackPaise
            ? t("tourism.fee.cancelBack", { amount: rupees(feeBackPaise) })
            : t("tourism.fee.cancelNone")
          : null,
      ]
        .filter(Boolean)
        .join(" "),
      confirmLabel: t(`tourism.${kind}`),
      cancelLabel: t("tourism.keepIt"),
      destructive: kind === "cancel",
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    const res = await callTourism(t, "POST", `cases/${caseId}/status`, { to, ...(to === "CANCELLED" ? { cancelRefundPaise: feeBackPaise } : {}) });
    setBusy(false);
    if (!res.ok) setError(res.message);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      {dialog}
      <div className="flex flex-wrap gap-2">
        {resumeTo && next.includes(resumeTo) ? (
          <button type="button" disabled={busy} className="uv-btn-primary h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11" onClick={() => void move(resumeTo, "resume")}>
            <CirclePlay className="size-4" aria-hidden />
            {t("tourism.resume")}
          </button>
        ) : null}
        {next.includes("PAUSED") ? (
          <button type="button" disabled={busy} className="uv-btn-secondary h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11" onClick={() => void move("PAUSED", "pause")}>
            <CirclePause className="size-4" aria-hidden />
            {t("tourism.pause")}
          </button>
        ) : null}
        {next.includes("CANCELLED") ? (
          <button type="button" disabled={busy} className="uv-btn-ghost h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11" onClick={() => void move("CANCELLED", "cancel")}>
            <CircleX className="size-4" aria-hidden />
            {t("tourism.cancel")}
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
