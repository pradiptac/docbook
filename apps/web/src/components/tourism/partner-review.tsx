"use client";

import { useState } from "react";
import { Ban, Check, Download, Paperclip, RotateCcw } from "lucide-react";
import type { TourismPartnerDecision, TourismPartnerReviewDto } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDate } from "@/lib/format-ist";
import { AREA, useSave } from "./desk-case";
import { PartnerFacts } from "./partner-facts";
import { PartnerHead, PartnerStatePill } from "./partner-parts";
import { callTourism } from "./parts";

/** One business to review: details, documents and the decision. */
export function PartnerReviewCard({ partner: p }: { partner: TourismPartnerReviewDto }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  const [asking, setAsking] = useState<"refuse" | "suspend" | null>(null);
  const [reason, setReason] = useState("");
  const name = p.businessName ?? t(`tourism.partner.type.${p.type}`);

  async function decide(answer: TourismPartnerDecision) {
    if (answer === "suspend" && !(await confirm({ title: t("tourism.partner.suspendTitle", { name }), description: t("tourism.partner.suspendBody"), confirmLabel: t("tourism.partner.suspend"), cancelLabel: t("tourism.keepIt"), destructive: true }))) return;
    if (await save(callTourism(t, "POST", `review/partners/${p.id}`, { answer, submissions: p.submissions, reason: reason || null }))) setAsking(null);
  }
  const button = "h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11";
  return (
    <article className="uv-panel flex min-w-0 flex-col gap-3.5 p-4 sm:p-5">
      {dialog}
      <PartnerHead type={p.type} name={name} t={t}>
        <PartnerStatePill status={p.status} t={t} />
      </PartnerHead>
      <p className="text-xs text-muted-foreground tabular-nums">
        {t("tourism.partner.appliedBy", { name: p.ownerName })}
        {p.submittedAt ? ` · ${t("tourism.received", { date: formatDate(p.submittedAt) })}` : ""}
      </p>
      <PartnerFacts partner={p} t={t} />
      <section className="flex flex-col gap-1.5" aria-label={t("tourism.partner.docs")}>
        <h3 className="text-xs text-muted-foreground">{t("tourism.partner.docs")}</h3>
        {p.documents.length ? (
          <ul className="flex flex-wrap gap-2">
            {p.documents.map((d) => (
              <li key={d.id} className="max-w-full">
                <a href={`/api/v1/tourism/partner/documents/${d.id}`} download className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-xl border border-border px-3 py-1.5 text-sm hover:bg-muted max-md:min-h-11">
                  <Paperclip className="size-4 shrink-0 text-hue-lavender" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{d.fileName}</span>
                    <span className="block text-xs text-muted-foreground">{t(`tourism.partner.docKind.${d.kind}`)}</span>
                  </span>
                  <Download className="size-4 shrink-0 text-brand" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("tourism.partner.noDocs")}</p>
        )}
      </section>
      {p.reason ? (
        <p className="rounded-xl bg-muted/60 p-3 text-sm break-words whitespace-pre-line">
          <span className="font-medium">{t("tourism.reason")}:</span> {p.reason}
        </p>
      ) : null}
      {asking ? (
        <form
          className="flex flex-col gap-2 rounded-xl border border-border p-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            void decide(asking);
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("tourism.partner.reasonHint")}
            <textarea className={AREA} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || !reason.trim()} className={`uv-btn-primary ${button}`}>
              <Ban className="size-4" aria-hidden />
              {t(asking === "refuse" ? "tourism.partner.doRefuse" : "tourism.partner.suspend")}
            </button>
            <button type="button" className={`uv-btn-ghost ${button}`} onClick={() => setAsking(null)}>
              {t("common.cancel")}
            </button>
          </div>
        </form>
      ) : null}
      {alert}
      {asking ? null : (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3.5 empty:hidden">
          {p.status === "SUBMITTED" ? (
            <>
              <button type="button" disabled={busy} className={`uv-btn-primary ${button}`} onClick={() => void decide("approve")}>
                <Check className="size-4" aria-hidden />
                {t("tourism.partner.approve")}
              </button>
              <button type="button" disabled={busy} className={`uv-btn-secondary ${button}`} onClick={() => setAsking("refuse")}>
                <Ban className="size-4" aria-hidden />
                {t("tourism.partner.doRefuse")}
              </button>
            </>
          ) : null}
          {p.status === "APPROVED" ? (
            <button type="button" disabled={busy} className={`uv-btn-secondary ${button}`} onClick={() => setAsking("suspend")}>
              <Ban className="size-4" aria-hidden />
              {t("tourism.partner.suspend")}
            </button>
          ) : null}
          {p.status === "SUSPENDED" ? (
            <button type="button" disabled={busy} className={`uv-btn-primary ${button}`} onClick={() => void decide("reinstate")}>
              <RotateCcw className="size-4" aria-hidden />
              {t("tourism.partner.reinstate")}
            </button>
          ) : null}
        </div>
      )}
    </article>
  );
}
