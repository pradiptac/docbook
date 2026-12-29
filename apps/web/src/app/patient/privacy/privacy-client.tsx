"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Clock, Download, Eraser, FileDown, Info, Lock, type LucideIcon } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { ErasureLists } from "@/components/privacy/erasure-lists";
import { DataList } from "@/components/ui/data-list/data-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatDateTime } from "@/lib/format-ist";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { getStatusMeta } from "@/lib/status";
import { cn } from "@/lib/utils";

type PrivacyRequest = {
  id: string;
  type: string;
  status: string;
  completedAt: string | null;
  createdAt: string;
  availableUntil: string | null;
  declineReason: string | null;
};

const STATUS: Record<string, MessageKey> = {
  PENDING: "privacyPage.received",
  PROCESSING: "privacyPage.working",
  COMPLETED: "privacyPage.done",
  REJECTED: "privacyPage.declined",
  FAILED: "privacyPage.failed",
};
const isOpen = (r: PrivacyRequest) => r.status === "PENDING" || r.status === "PROCESSING";

export function PrivacyClient({ initialRequests }: { initialRequests: PrivacyRequest[] }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const copyOpen = initialRequests.some((r) => r.type === "EXPORT" && isOpen(r));
  const eraseOpen = initialRequests.some((r) => r.type === "ERASURE" && isOpen(r));
  const ready = initialRequests.find((r) => r.availableUntil);

  async function submit(kind: "export" | "erasure") {
    setBusy(true);
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/v1/privacy/${kind}`, { method: "POST" }).catch(() => null);
    if (res?.ok) {
      setMessage(t(kind === "export" ? "privacyPage.copySent" : "privacyPage.eraseSent"));
      setConfirmErase(false);
      router.refresh();
    } else {
      setError(t("privacyPage.sendFailed"));
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div aria-live="polite" className="empty:hidden">
        {message ? (
          <p className="flex items-center gap-2.5 rounded-2xl bg-hue-mint-soft px-4 py-3 text-sm">
            <CircleCheck className="size-4 shrink-0 text-hue-mint" aria-hidden />
            {message}
          </p>
        ) : null}
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Card icon={FileDown} hue="sky" title={t("privacyPage.copyTitle")}>
        <p className="text-sm">{t("privacyPage.copyBody")}</p>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
          {t("privacyPage.copyNot")}
        </p>
        {ready ? (
          <div className="flex flex-col gap-2 rounded-xl bg-hue-mint-soft p-3 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <CircleCheck className="size-4 shrink-0 text-hue-mint" aria-hidden />
              {t("privacyPage.ready", { date: formatDate(ready.availableUntil) })}
            </p>
            <p className="flex items-center gap-2">
              <Lock className="size-4 shrink-0 text-hue-mint" aria-hidden />
              {t("privacyPage.private")}
            </p>
            <a href={`/api/v1/privacy/requests/${encodeURIComponent(ready.id)}/download`} className="uv-btn-primary h-10 gap-1.5 self-start px-4 text-sm max-md:min-h-11">
              <Download className="size-4" aria-hidden />
              {t("privacyPage.download")}
            </a>
          </div>
        ) : null}
        <button type="button" className={cn(ready ? "uv-btn-secondary" : "uv-btn-primary", "h-10 gap-1.5 self-start px-4 text-sm max-md:min-h-11")} disabled={busy || copyOpen} onClick={() => void submit("export")}>
          {copyOpen ? <Clock className="size-4" aria-hidden /> : <FileDown className="size-4" aria-hidden />}
          {t(copyOpen ? "privacyPage.copyAsked" : "privacyPage.copyAsk")}
        </button>
      </Card>

      <Card icon={Eraser} hue="rose" title={t("privacyPage.eraseTitle")}>
        <p className="text-sm">{t("privacyPage.eraseBody")}</p>
        <ErasureLists />
        {confirmErase && !eraseOpen ? (
          <div role="group" aria-labelledby="erase-confirm-title" className="flex flex-col gap-3 rounded-xl bg-hue-rose-soft p-4 text-sm">
            <p id="erase-confirm-title" className="font-medium">
              {t("privacyPage.eraseConfirmTitle")}
            </p>
            <p>{t("privacyPage.eraseConfirmBody")}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="uv-btn-danger h-10 px-4 max-md:min-h-11" disabled={busy} onClick={() => void submit("erasure")}>
                {t("privacyPage.eraseYes")}
              </button>
              <button type="button" className="uv-btn-secondary h-10 px-4 max-md:min-h-11" disabled={busy} onClick={() => setConfirmErase(false)} autoFocus>
                {t("privacyPage.keepData")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="uv-btn-secondary h-10 gap-1.5 self-start px-4 text-sm max-md:min-h-11" disabled={busy || eraseOpen} onClick={() => setConfirmErase(true)}>
            {eraseOpen ? <Clock className="size-4" aria-hidden /> : <Eraser className="size-4" aria-hidden />}
            {t(eraseOpen ? "privacyPage.eraseAsked" : "privacyPage.eraseAsk")}
          </button>
        )}
      </Card>

      <Card icon={Clock} hue="lavender" title={t("privacyPage.requests")}>
        {initialRequests.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("privacyPage.none")}</p>
        ) : (
          <DataList
            listId="patient-privacy-requests"
            label={t("privacyPage.requests")}
            cardsClassName="flex flex-col divide-y divide-border"
            columns={[
              { id: "date", header: t("engage.hDate") },
              { id: "type", header: t("engage.hKind") },
              { id: "status", header: t("table.colStatus") },
              { id: "done", header: t("privacyPage.done") },
              { id: "reason", header: t("tourism.reason") },
            ]}
            rows={initialRequests.map((r) => {
              const copy = r.type === "EXPORT";
              const Icon = copy ? FileDown : Eraser;
              const status = STATUS[r.status] ? t(STATUS[r.status]!) : undefined;
              return {
                id: r.id,
                cells: {
                  date: { v: formatDateTime(r.createdAt), sort: r.createdAt },
                  type: { v: t(copy ? "privacyPage.typeExport" : "privacyPage.typeErasure") },
                  status: { v: status ?? getStatusMeta(r.status).label, node: <StatusBadge status={r.status} label={status} /> },
                  done: { v: r.completedAt ? formatDateTime(r.completedAt) : null, sort: r.completedAt },
                  reason: { v: r.status === "REJECTED" ? r.declineReason : null },
                },
                card: (
                <div className="flex items-start gap-3 py-3 text-sm">
                  <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[copy ? "sky" : "rose"])}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {t(copy ? "privacyPage.typeExport" : "privacyPage.typeErasure")}
                      <StatusBadge status={r.status} label={status} />
                    </p>
                    <p className="text-muted-foreground">
                      {t("privacyPage.askedOn", { date: formatDateTime(r.createdAt) })}
                      {r.completedAt && r.status !== "REJECTED" ? ` · ${t("privacyPage.doneOn", { date: formatDateTime(r.completedAt) })}` : ""}
                    </p>
                    {r.status === "REJECTED" && r.completedAt ? (
                      <div className="mt-1 flex flex-col gap-1 rounded-xl bg-hue-amber-soft p-3">
                        <p className="font-medium">{t("privacyPage.declinedOn", { date: formatDate(r.completedAt) })}</p>
                        {r.declineReason ? <p className="break-words whitespace-pre-line">{r.declineReason}</p> : null}
                        <p className="text-muted-foreground">{t("privacyPage.askAgain")}</p>
                      </div>
                    ) : null}
                    {copy && r.status === "COMPLETED" ? <p className="text-muted-foreground">{r.availableUntil ? t("privacyPage.ready", { date: formatDate(r.availableUntil) }) : t("privacyPage.over")}</p> : null}
                  </div>
                </div>
                ),
              };
            })}
          />
        )}
      </Card>
    </div>
  );
}

function Card({ icon: Icon, hue, title, children }: { icon: LucideIcon; hue: Hue; title: string; children: React.ReactNode }) {
  return (
    <section className="uv-panel flex min-w-0 flex-col gap-3 p-4 sm:p-5">
      <h2 className="flex items-center gap-3 text-base font-semibold">
        <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-2xl", HUE_TILE[hue])}>
          <Icon className="size-5" aria-hidden />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
