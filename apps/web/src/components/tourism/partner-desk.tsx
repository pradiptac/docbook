"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, CircleCheck, CircleHelp, IndianRupee, Pencil, Phone, PlayCircle, Send, Undo2 } from "lucide-react";
import type { TourismPartnerDeskRequestDto, TourismPartnerPastDto } from "@docbook/business-logic";
import type { TourismPartnerProgress } from "@docbook/database";
import { DateField } from "@/components/forms/date-field";
import { paiseToRupeesInput, RupeeInput, rupeesInputToPaise } from "@/components/forms/rupee-input";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { formatDate, formatDateKey, istDateKey } from "@/lib/format-ist";
import { rupees } from "@/components/offers/money";
import { AREA } from "./desk-case";
import { PartnerHead, PartnerProgressFacts, PartnerStatusPill, PartnerText, QuoteDetails, QuoteTotal } from "./partner-parts";
import { callTourism, travelWindow } from "./parts";
import { QuestionList, type T } from "./request-parts";
import { DataList } from "@/components/ui/data-list/data-list";

type R = TourismPartnerDeskRequestDto;

/** The same words as PartnerStatusPill, for search and export. */
const partnerStatus = (r: R, t: T) =>
  r.status === "CHOSEN" && r.progress
    ? t(`tourism.partner.progress.${r.progress}`)
    : r.status === "QUOTE"
      ? t("tourism.partner.quoteSent")
      : t(r.status === "QUESTION" ? "tourism.req.status.asked" : `tourism.req.status.${r.status}`);

/** The requests a travel partner may answer: what the patient agreed to show, and the partner's own answers. */
export function PartnerRequests({ requests, maxQuestions, quoteDays }: { requests: R[]; maxQuestions: number; quoteDays: number }) {
    const t = useT();
  return (
    <DataList
      listId="partner-requests"
      label={t("tourism.partner.navRequests")}
      cardsClassName="grid items-start gap-4 lg:grid-cols-2"
      columns={[
        { id: "reference", header: t("tourism.req.reference") },
        { id: "service", header: t("tourism.partner.service") },
        { id: "city", header: t("tourism.dCity") },
        { id: "dates", header: t("tourism.dDates") },
        { id: "message", header: t("tourism.req.message") },
        { id: "received", header: t("tourism.status.SUBMITTED") },
        { id: "quote", header: t("tourism.partner.yourQuote") + " (₹)", align: "right" },
        { id: "booking", header: t("tourism.partner.bookingRef") },
        { id: "status", header: t("table.colStatus") },
      ]}
      rows={requests.map((r) => ({
        id: r.id,
        cells: {
          reference: { v: r.reference },
          service: { v: t(`tourism.partner.type.${r.service}`) },
          city: { v: r.city },
          dates: { v: travelWindow(t, r.dateFrom, r.dateTo), sort: r.dateFrom },
          message: { v: r.message },
          received: { v: formatDate(r.receivedAt), sort: r.receivedAt },
          quote: { v: r.quote ? r.quote.totalPaise / 100 : null, node: r.quote ? rupees(r.quote.totalPaise) : undefined },
          booking: { v: r.bookingReference },
          status: { v: partnerStatus(r, t), node: r.status === "SENT" ? undefined : <PartnerStatusPill r={r} t={t} asPartner /> },
        },
        card: <PartnerRequest r={r} maxQuestions={maxQuestions} quoteDays={quoteDays} />,
      }))}
    />
  );
}

/** What the partner wrote on requests that are over. */
export function PartnerPast({ past }: { past: TourismPartnerPastDto[] }) {
  const t = useT();
  return (
    <details className="uv-panel p-4 sm:p-5">
      <summary className="cursor-pointer text-sm font-medium max-md:py-2">
        {t("tourism.req.past")} ({past.length})
      </summary>
      <p className="pt-1 text-xs text-muted-foreground">{t("tourism.partner.pastHint")}</p>
      <DataList
        listId="partner-past-requests"
        label={t("tourism.req.past")}
        columns={[
          { id: "reference", header: t("tourism.req.reference") },
          { id: "service", header: t("tourism.partner.service") },
          { id: "total", header: t("tourism.partner.total") + " (₹)", align: "right" },
          { id: "from", header: t("tourism.partner.from") },
          { id: "to", header: t("tourism.partner.to") },
          { id: "booking", header: t("tourism.partner.bookingRef") },
          { id: "progress", header: t("table.colStatus") },
          { id: "reason", header: t("tourism.reason") },
        ]}
        cardsClassName="flex flex-col divide-y divide-border"
        rows={past.map((p) => ({
          id: p.reference,
          cells: {
            reference: { v: p.reference },
            service: { v: t(`tourism.partner.type.${p.service}`) },
            total: { v: p.quote.totalPaise / 100, node: rupees(p.quote.totalPaise) },
            from: { v: formatDateKey(p.quote.dateFrom), sort: p.quote.dateFrom },
            to: { v: formatDateKey(p.quote.dateTo), sort: p.quote.dateTo },
            booking: { v: p.bookingReference },
            progress: { v: p.progress ? t(`tourism.partner.progress.${p.progress}`) : null },
            reason: { v: p.cannotReason },
          },
          card: (
            <div className="flex flex-col gap-3 py-3.5">
              <PartnerHead type={p.service} name={p.reference} t={t} />
              <QuoteTotal quote={p.quote} t={t} />
              <QuoteDetails quote={p.quote} t={t} />
              <PartnerProgressFacts r={p} t={t} />
            </div>
          ),
        }))}
        className="pt-3"
      />
    </details>
  );
}

type Open = "quote" | "question" | "confirm" | "cannot" | null;

function PartnerRequest({ r, maxQuestions, quoteDays }: { r: R; maxQuestions: number; quoteDays: number }) {
  const t = useT();
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function send(method: "POST" | "DELETE", action: string, body?: unknown) {
    setBusy(true);
    setError(null);
    setDone(false);
    const res = await callTourism(t, method, `partner/requests/${r.id}/${action}`, body, "tourism.req.eQuestions");
    setBusy(false);
    if (res.ok) {
      setOpen(null);
      setDone(method === "POST" && action !== "decline");
    } else setError(res.code === "NOT_FOUND" ? t("tourism.req.eGone") : res.message);
    router.refresh();
  }
  const progress = (to: TourismPartnerProgress, more?: { bookingReference?: string; reason?: string }) => send("POST", "progress", { from: r.progress, to, ...more });
  async function withdraw() {
    if (!r.quote) return;
    if (await confirm({ title: t("tourism.partner.withdrawTitle"), description: t("tourism.req.withdrawBody"), confirmLabel: t("tourism.takeBack"), cancelLabel: t("tourism.keepIt"), destructive: true })) {
      await send("DELETE", "quote", { quoteId: r.quote.id });
    }
  }
  async function decline() {
    if (await confirm({ title: t("tourism.req.declineTitle"), description: t("tourism.req.declineBody"), confirmLabel: t("tourism.req.decline"), cancelLabel: t("tourism.keepIt"), destructive: true })) {
      await send("POST", "decline");
    }
  }

  const chosen = r.status === "CHOSEN";
  const over = r.progress === "DONE" || r.progress === "CANNOT";
  const secondary = "uv-btn-secondary h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11";
  const primary = "uv-btn-primary h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11";
  return (
        <article className="uv-panel flex min-w-0 flex-col gap-3.5 p-4 sm:p-5">
      {dialog}
      <PartnerHead type={r.service} name={null} city={r.city} t={t}>
        {r.status === "SENT" ? null : <PartnerStatusPill r={r} t={t} asPartner />}
      </PartnerHead>
      <PartnerText text={r} t={t} skipService />
      <p className="text-xs text-muted-foreground tabular-nums">
        {t("tourism.received", { date: formatDate(r.receivedAt) })} · {t("tourism.req.seeUntil", { date: formatDate(r.visibleUntil) })}
      </p>
      <QuestionList questions={r.questions} t={t} />
      {chosen && !over ? (
        <div className="flex flex-col gap-2 rounded-xl bg-hue-mint-soft p-3 text-sm">
          {r.progress ? null : (
            <p className="flex items-start gap-2">
              <CircleCheck className="mt-0.5 size-4 shrink-0 text-hue-mint" aria-hidden />
              {t("tourism.partner.choseYou")}
            </p>
          )}
          <p className="flex items-start gap-2">
            <Phone className="mt-0.5 size-4 shrink-0 text-hue-mint" aria-hidden />
            {r.phone ? (
              <span>
                {t("tourism.partner.phone")}:{" "}
                <a className="font-semibold text-brand tabular-nums" href={`tel:${r.phone}`}>
                  {r.phone}
                </a>
              </span>
            ) : (
              t("tourism.partner.noPhone")
            )}
          </p>
        </div>
      ) : null}
      {chosen ? <PartnerProgressFacts r={r} t={t} /> : null}
      {r.quote && open !== "quote" ? (
        <section className="flex flex-col gap-3 rounded-xl border border-border p-3.5">
          <h3 className="text-sm font-semibold">{t("tourism.partner.yourQuote")}</h3>
          <QuoteTotal quote={r.quote} t={t} />
          <QuoteDetails quote={r.quote} t={t} />
        </section>
      ) : null}
      {open === "quote" ? <QuoteForm r={r} busy={busy} days={quoteDays} onSend={(body) => void send("POST", "quote", body)} onClose={() => setOpen(null)} /> : null}
      {open === "question" ? (
        <TextForm
          label={t("tourism.req.question")}
          hint={t("tourism.req.askHint")}
          button={t("tourism.req.sendQuestion")}
          max={500}
          busy={busy}
          onSend={(question) => void send("POST", "question", { question })}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === "confirm" ? (
        <TextForm
          line
          label={t("tourism.partner.bookingRef")}
          button={t("tourism.partner.doConfirm")}
          max={60}
          busy={busy}
          onSend={(bookingReference) => void progress("CONFIRMED", { bookingReference })}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === "cannot" ? (
        <TextForm label={t("tourism.partner.cannotWhy")} button={t("tourism.partner.doCannot")} max={500} busy={busy} onSend={(reason) => void progress("CANNOT", { reason })} onClose={() => setOpen(null)} />
      ) : null}
      <p aria-live="polite" className="text-sm text-success empty:hidden">
        {done ? t("tourism.req.sent") : null}
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {open || over ? null : (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3.5">
          {chosen ? (
            <>
              {r.progress === null ? (
                <button type="button" disabled={busy} className={primary} onClick={() => setOpen("confirm")}>
                  <CircleCheck className="size-4" aria-hidden />
                  {t("tourism.partner.doConfirm")}
                </button>
              ) : null}
              {r.progress === "CONFIRMED" ? (
                <button type="button" disabled={busy} className={primary} onClick={() => void progress("IN_PROGRESS")}>
                  <PlayCircle className="size-4" aria-hidden />
                  {t("tourism.partner.doStart")}
                </button>
              ) : null}
              {r.progress === "IN_PROGRESS" ? (
                <button type="button" disabled={busy} className={primary} onClick={() => void progress("DONE")}>
                  <CircleCheck className="size-4" aria-hidden />
                  {t("tourism.partner.doDone")}
                </button>
              ) : null}
              <button type="button" disabled={busy} className="uv-btn-ghost h-9 gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => setOpen("cannot")}>
                <Ban className="size-4" aria-hidden />
                {t("tourism.partner.doCannot")}
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy} className={r.quote ? secondary : primary} onClick={() => setOpen("quote")}>
                {r.quote ? <Pencil className="size-4" aria-hidden /> : <IndianRupee className="size-4" aria-hidden />}
                {t(r.quote ? "tourism.consent.change" : "tourism.partner.giveQuote")}
              </button>
              {r.quote ? (
                <button type="button" disabled={busy} className={secondary} onClick={() => void withdraw()}>
                  <Undo2 className="size-4" aria-hidden />
                  {t("tourism.takeBack")}
                </button>
              ) : null}
              {r.status === "SENT" && r.questions.length < maxQuestions ? (
                <button type="button" disabled={busy} className={secondary} onClick={() => setOpen("question")}>
                  <CircleHelp className="size-4" aria-hidden />
                  {t("tourism.req.ask")}
                </button>
              ) : null}
              <button type="button" disabled={busy} className="uv-btn-ghost h-9 gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void decline()}>
                <Ban className="size-4" aria-hidden />
                {t("tourism.req.decline")}
              </button>
            </>
          )}
        </div>
      )}
        </article>
  );
}

function FormButtons({ label, disabled, onClose }: { label: string; disabled: boolean; onClose: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-2 pt-1">
      <button type="submit" disabled={disabled} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
        <Send className="size-4" aria-hidden />
        {label}
      </button>
      <button type="button" className="uv-btn-ghost h-10 px-4 text-sm max-md:min-h-11" onClick={onClose}>
        {t("common.cancel")}
      </button>
    </div>
  );
}

function TextForm({
  label,
  hint,
  button,
  max,
  line = false,
  busy,
  onSend,
  onClose,
}: {
  label: string;
  hint?: string;
  button: string;
  max: number;
  /** One line instead of a box. */
  line?: boolean;
  busy: boolean;
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  return (
    <form
      className="flex flex-col gap-2 rounded-xl border border-border p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        onSend(text);
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {label}
        {line ? <Input value={text} maxLength={max} onChange={(e) => setText(e.target.value)} /> : <textarea className={AREA} maxLength={max} value={text} onChange={(e) => setText(e.target.value)} />}
      </label>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <FormButtons label={button} disabled={busy || !text.trim()} onClose={onClose} />
    </form>
  );
}

const DAY_MS = 86_400_000;

function QuoteForm({ r, busy, days, onSend, onClose }: { r: R; busy: boolean; days: number; onSend: (body: unknown) => void; onClose: () => void }) {
  const t = useT();
  const q = r.quote;
  const [today] = useState(() => istDateKey(new Date()));
  const [last] = useState(() => istDateKey(new Date(Date.now() + days * DAY_MS)));
  const [v, setV] = useState({
    total: paiseToRupeesInput(q?.totalPaise),
    dateFrom: q?.dateFrom ?? r.dateFrom ?? "",
    dateTo: q?.dateTo ?? r.dateTo ?? "",
    validUntil: q && !q.expired ? q.validUntil : "",
    included: q?.included ?? "",
    notIncluded: q?.notIncluded ?? "",
    cancellation: q?.cancellation ?? "",
  });
  const set = (key: keyof typeof v, value: string) => setV((now) => ({ ...now, [key]: value }));
  const total = rupeesInputToPaise(v.total);
  const ready = Boolean(total && v.dateFrom && v.dateTo >= v.dateFrom && v.validUntil && v.included.trim() && v.cancellation.trim());
  const label = "flex flex-col gap-1.5 text-sm font-medium";
  const date = (key: "dateFrom" | "dateTo" | "validUntil", text: string, max?: string) => (
    <div className={label}>
      <label htmlFor={`${r.id}-${key}`}>{text}</label>
      <DateField id={`${r.id}-${key}`} value={v[key]} min={key === "dateTo" ? v.dateFrom || today : today} max={max} onChange={(k) => set(key, k)} />
    </div>
  );
  const area = (key: "included" | "notIncluded" | "cancellation", text: string, optional = false) => (
    <label className={label}>
      <span>
        {text}
        {optional ? <span className="font-normal text-muted-foreground"> ({t("tourism.req.optional")})</span> : null}
      </span>
      <textarea className={AREA} maxLength={1000} value={v[key]} onChange={(e) => set(key, e.target.value)} />
    </label>
  );
  return (
    <form
      className="flex flex-col gap-3.5 rounded-xl border border-border p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        onSend({ totalPaise: total, dateFrom: v.dateFrom, dateTo: v.dateTo, validUntil: v.validUntil, included: v.included, notIncluded: v.notIncluded, cancellation: v.cancellation, replaces: q?.id ?? null });
      }}
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className={label}>
          {t("tourism.partner.total")}
          <RupeeInput value={v.total} onChange={(e) => set("total", e.target.value)} />
        </label>
        {date("validUntil", t("tourism.req.validUntil"), last)}
        {date("dateFrom", t("tourism.partner.from"))}
        {date("dateTo", t("tourism.partner.to"))}
      </div>
      {area("included", t("tourism.req.included"))}
      {area("notIncluded", t("tourism.req.notIncluded"), true)}
      {area("cancellation", t("tourism.partner.cancellation"))}
      <FormButtons label={t("tourism.partner.sendQuote")} disabled={busy || !ready} onClose={onClose} />
    </form>
  );
}
