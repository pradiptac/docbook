"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, FileText, ShieldOff } from "lucide-react";
import type { TourismConsentDto, TourismConsentWithOpenings } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDate, formatDateKey, formatDateTime } from "@/lib/format-ist";
import { ConsentStateBadge, RecipientIcon } from "./consent-parts";
import { callTourism } from "./parts";

type Opening = TourismConsentWithOpenings["openings"][number];

/** What the patient shares, with one button to stop each. `openings` only on a trip request. */
export function ConsentList({ consents }: { consents: (TourismConsentDto & { openings?: Opening[] })[] }) {
  const t = useT();
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function stop(id: string, name: string) {
    const ok = await confirm({
      title: t("tourism.consent.stopTitle", { name }),
      description: t("tourism.consent.stopBody"),
      confirmLabel: t("tourism.consent.stop"),
      cancelLabel: t("tourism.keepIt"),
      destructive: true,
    });
    if (!ok) return;
    setBusy(id);
    setError(null);
    const res = await callTourism(t, "DELETE", `my-consents/${id}`);
    setBusy(null);
    if (!res.ok) setError(res.message);
    router.refresh();
  }

  return (
    <>
      {dialog}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {consents.map((g) => (
          <li key={g.id} className="flex flex-col gap-2.5 rounded-xl border border-border p-3">
            <div className="flex items-start gap-3">
              <RecipientIcon kind={g.recipient.kind} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold break-words">{g.recipient.name}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {t(`tourism.consent.purpose.${g.purpose}` as MessageKey)} · {t("tourism.untilDate", { date: formatDate(g.expiresAt) })}
                </p>
              </div>
              <ConsentStateBadge state={g.state} t={t} />
            </div>
            {g.state === "on_hold" ? <p className="text-xs text-muted-foreground">{t("tourism.consent.onHold")}</p> : null}
            {g.records.length ? (
              <ul className="flex flex-col gap-2">
                {g.records.map((r) => (
                  <li key={r.id} className="flex items-start gap-2 text-sm">
                    <FileText className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="break-words">{r.title}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {t(`engage.hKind_${r.kind}` as MessageKey)} · {formatDateKey(r.recordDate)}
                      </p>
                      {g.openings ? <Openings list={g.openings.filter((o) => o.recordId === r.id)} /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">{t("tourism.consent.deleted")}</p>
            )}
            {g.state === "active" || g.state === "on_hold" ? (
              <button type="button" disabled={busy !== null} className="uv-btn-secondary h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void stop(g.id, g.recipient.name)}>
                <ShieldOff className="size-4" aria-hidden />
                {t("tourism.consent.stop")}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The last time it was opened, and how many times before. */
function Openings({ list }: { list: Opening[] }) {
  const t = useT();
  const last = list[0];
  if (!last) return <p className="text-xs text-muted-foreground">{t("tourism.consent.notOpened")}</p>;
  return (
    <p className="flex items-start gap-1.5 text-xs text-hue-teal tabular-nums">
      <Eye className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>
        {t("tourism.consent.opened", { name: last.doctorName ?? t("tourism.consent.aDoctor"), date: formatDateTime(last.openedAt) })}
        {list.length > 1 ? ` · ${t("tourism.consent.moreOpenings", { n: list.length - 1 })}` : ""}
      </span>
    </p>
  );
}
