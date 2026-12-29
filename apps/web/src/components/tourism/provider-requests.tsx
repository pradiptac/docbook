"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, CircleCheck, CircleHelp, FileLock2, IndianRupee, Pencil, Send, Undo2 } from "lucide-react";
import type { TourismProviderRequestDto } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { paiseToRupeesInput, RupeeInput, rupeesInputToPaise } from "@/components/forms/rupee-input";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { formatDate, formatDateKey, istDateKey } from "@/lib/format-ist";
import { rupees } from "@/components/offers/money";
import { AREA } from "./desk-case";
import { callTourism, travelWindow } from "./parts";
import { OptionPrice, OptionRow, optionRows, ProviderHead, QuestionList, RequestStatusPill, RequestText } from "./request-parts";
import { DataList } from "@/components/ui/data-list/data-list";

const LABEL = { QUESTION: "tourism.req.status.asked", OPTION: "tourism.req.status.answered" } as const;

/** The requests a doctor, clinic or lab may answer. */
export function ProviderRequests({ requests, maxQuestions, optionDays }: { requests: TourismProviderRequestDto[]; maxQuestions: number; optionDays: number }) {
    const t = useT();
  return (
    <DataList
      listId="provider-travel-requests"
      label={t("tourism.partner.navRequests")}
      cardsClassName="grid items-start gap-4 lg:grid-cols-2"
      columns={[
        { id: "reference", header: t("tourism.req.reference") },
        { id: "treatment", header: t("tourism.dTreatment") },
        { id: "asked", header: t("table.colAsked") },
        { id: "dates", header: t("tourism.dDates") },
        { id: "message", header: t("tourism.req.message") },
        { id: "received", header: t("tourism.status.SUBMITTED") },
        { id: "min", header: t("tourism.req.minPrice") + " (₹)", align: "right" },
        { id: "max", header: t("tourism.req.maxPrice") + " (₹)", align: "right" },
        { id: "until", header: t("tourism.req.validUntil") },
        { id: "status", header: t("table.colStatus") },
      ]}
      rows={requests.map((r) => {
        const status = t(r.status === "SENT" || r.status === "CHOSEN" ? `tourism.req.status.${r.status}` : LABEL[r.status]);
        return {
          id: r.id,
          cells: {
            reference: { v: r.reference },
            treatment: { v: r.treatment ?? t("tourism.req.untitled") },
            asked: { v: r.askedName },
            dates: { v: travelWindow(t, r.travelFrom, r.travelTo), sort: r.travelFrom },
            message: { v: r.message },
            received: { v: formatDate(r.receivedAt), sort: r.receivedAt },
            min: { v: r.option ? r.option.minPaise / 100 : null, node: r.option ? rupees(r.option.minPaise) : undefined },
            max: { v: r.option ? r.option.maxPaise / 100 : null, node: r.option ? rupees(r.option.maxPaise) : undefined },
            until: { v: r.option ? formatDateKey(r.option.validUntil) : null, sort: r.option?.validUntil },
            status: {
              v: status,
              node:
                r.status === "SENT" ? undefined : (
                  <RequestStatusPill status={r.status} label={r.status === "CHOSEN" ? undefined : status} t={t} />
                ),
            },
          },
          card: <ProviderRequest r={r} maxQuestions={maxQuestions} optionDays={optionDays} />,
        };
      })}
    />
  );
}

function ProviderRequest({ r, maxQuestions, optionDays }: { r: TourismProviderRequestDto; maxQuestions: number; optionDays: number }) {
  const t = useT();
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [open, setOpen] = useState<"option" | "question" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function send(method: "POST" | "DELETE", action: string, body?: unknown) {
    setBusy(true);
    setError(null);
    setDone(false);
    const res = await callTourism(t, method, `provider-requests/${r.id}/${action}`, body, "tourism.req.eQuestions");
    setBusy(false);
    if (res.ok) {
      setOpen(null);
      setDone(action === "option" && method === "POST" ? true : action === "question");
    } else setError(res.code === "NOT_FOUND" ? t("tourism.req.eGone") : res.message);
    router.refresh();
  }
  async function withdraw() {
    if (!r.option) return;
    if (await confirm({ title: t("tourism.req.withdrawTitle"), description: t("tourism.req.withdrawBody"), confirmLabel: t("tourism.takeBack"), cancelLabel: t("tourism.keepIt"), destructive: true })) {
      await send("DELETE", "option", { optionId: r.option.id });
    }
  }
  async function decline() {
    if (await confirm({ title: t("tourism.req.declineTitle"), description: t("tourism.req.declineBody"), confirmLabel: t("tourism.req.decline"), cancelLabel: t("tourism.keepIt"), destructive: true })) {
      await send("POST", "decline");
    }
  }

  const chosen = r.status === "CHOSEN";
  return (
        <article className="uv-panel flex min-w-0 flex-col gap-3.5 p-4 sm:p-5">
      {dialog}
      <ProviderHead kind={r.kind} name={r.treatment ?? t("tourism.req.untitled")} city={r.askedName} t={t}>
        {r.status === "SENT" ? null : <RequestStatusPill status={r.status} label={r.status === "CHOSEN" ? undefined : t(LABEL[r.status])} t={t} />}
      </ProviderHead>
      <RequestText text={{ ...r, treatment: null }} t={t} />
      <p className="text-xs text-muted-foreground tabular-nums">
        {t("tourism.received", { date: formatDate(r.receivedAt) })} · {t("tourism.req.seeUntil", { date: formatDate(r.visibleUntil) })}
      </p>
      <QuestionList questions={r.questions} t={t} />
      {r.sharedRecords.length ? (
        <Link href="/doctor/shared-records" className="uv-btn-secondary h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11">
          <FileLock2 className="size-4" aria-hidden />
          {t("tourism.req.seeRecords")}
        </Link>
      ) : null}
      {chosen ? (
        <p className="flex items-start gap-2 rounded-xl bg-hue-mint-soft p-3 text-sm">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-hue-mint" aria-hidden />
          {t("tourism.req.choseYou")}
        </p>
      ) : null}
      {r.option && open !== "option" ? (
        <section className="flex flex-col gap-3 rounded-xl border border-border p-3.5">
          <h3 className="text-sm font-semibold">{t("tourism.req.yourEstimate")}</h3>
          <OptionPrice option={r.option} t={t} />
          <div className="grid gap-3 sm:grid-cols-2">
            {optionRows(r.option, t).map((row) => (
              <OptionRow key={row.label} row={row} />
            ))}
          </div>
        </section>
      ) : null}
      {open === "option" ? <OptionForm r={r} busy={busy} days={optionDays} onSend={(body) => void send("POST", "option", body)} onClose={() => setOpen(null)} /> : null}
      {open === "question" ? <QuestionForm busy={busy} onSend={(question) => void send("POST", "question", { question })} onClose={() => setOpen(null)} /> : null}
      <p aria-live="polite" className="text-sm text-success empty:hidden">
        {done ? t("tourism.req.sent") : null}
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {chosen || open ? null : (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3.5">
          <button type="button" disabled={busy} className={`${r.option ? "uv-btn-secondary" : "uv-btn-primary"} h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11`} onClick={() => setOpen("option")}>
            {r.option ? <Pencil className="size-4" aria-hidden /> : <IndianRupee className="size-4" aria-hidden />}
            {t(r.option ? "tourism.consent.change" : "tourism.req.giveEstimate")}
          </button>
          {r.option ? (
            <button type="button" disabled={busy} className="uv-btn-secondary h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11" onClick={() => void withdraw()}>
              <Undo2 className="size-4" aria-hidden />
              {t("tourism.takeBack")}
            </button>
          ) : null}
          {r.status === "SENT" && r.questions.length < maxQuestions ? (
            <button type="button" disabled={busy} className="uv-btn-secondary h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11" onClick={() => setOpen("question")}>
              <CircleHelp className="size-4" aria-hidden />
              {t("tourism.req.ask")}
            </button>
          ) : null}
          <button type="button" disabled={busy} className="uv-btn-ghost h-9 gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void decline()}>
            <Ban className="size-4" aria-hidden />
            {t("tourism.req.decline")}
          </button>
        </div>
      )}
        </article>
  );
}

function QuestionForm({ busy, onSend, onClose }: { busy: boolean; onSend: (question: string) => void; onClose: () => void }) {
  const t = useT();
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
        {t("tourism.req.question")}
        <textarea className={AREA} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="text-xs text-muted-foreground">{t("tourism.req.askHint")}</p>
      <FormButtons label={t("tourism.req.sendQuestion")} disabled={busy || !text.trim()} onClose={onClose} />
    </form>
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

const DAY_MS = 86_400_000;

function OptionForm({ r, busy, days, onSend, onClose }: { r: TourismProviderRequestDto; busy: boolean; days: number; onSend: (body: unknown) => void; onClose: () => void }) {
  const t = useT();
  const o = r.option;
  const [today] = useState(() => istDateKey(new Date()));
  const [last] = useState(() => istDateKey(new Date(Date.now() + days * DAY_MS)));
  const [v, setV] = useState({
    service: o?.service ?? r.treatment ?? "",
    min: paiseToRupeesInput(o?.minPaise),
    max: paiseToRupeesInput(o?.maxPaise),
    included: o?.included ?? "",
    notIncluded: o?.notIncluded ?? "",
    earliestDate: o && o.earliestDate >= today ? o.earliestDate : "",
    stayDays: o?.stayDays == null ? "" : String(o.stayDays),
    validUntil: o && !o.expired ? o.validUntil : "",
    note: o?.note ?? "",
  });
  const set = (key: keyof typeof v, value: string) => setV((now) => ({ ...now, [key]: value }));
  const min = rupeesInputToPaise(v.min);
  const max = rupeesInputToPaise(v.max);
  const ready = Boolean(v.service.trim() && min && max && max >= min && v.earliestDate && v.validUntil);
  const label = "flex flex-col gap-1.5 text-sm font-medium";
  const optional = <span className="font-normal text-muted-foreground"> ({t("tourism.req.optional")})</span>;
  const area = (key: "included" | "notIncluded" | "note") => (
    <label className={label}>
      <span>
        {t(`tourism.req.${key}`)}
        {optional}
      </span>
      <textarea className={AREA} maxLength={1000} value={v[key]} onChange={(e) => set(key, e.target.value)} />
    </label>
  );
  return (
    <form
      className="flex flex-col gap-3.5 rounded-xl border border-border p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        onSend({
          service: v.service,
          minPaise: min,
          maxPaise: max,
          included: v.included,
          notIncluded: v.notIncluded,
          earliestDate: v.earliestDate,
          stayDays: v.stayDays === "" ? null : Number(v.stayDays),
          validUntil: v.validUntil,
          note: v.note,
          replaces: o?.id ?? null,
        });
      }}
    >
      <label className={label}>
        {t("tourism.req.service")}
        <Input value={v.service} maxLength={160} onChange={(e) => set("service", e.target.value)} />
      </label>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className={label}>
          {t("tourism.req.minPrice")}
          <RupeeInput value={v.min} onChange={(e) => set("min", e.target.value)} />
        </label>
        <label className={label}>
          {t("tourism.req.maxPrice")}
          <RupeeInput value={v.max} aria-invalid={min !== null && max !== null && max < min} onChange={(e) => set("max", e.target.value)} />
        </label>
        <div className={label}>
          <label htmlFor={`${r.id}-from`}>{t("tourism.req.earliest")}</label>
          <DateField id={`${r.id}-from`} value={v.earliestDate} min={today} onChange={(k) => set("earliestDate", k)} />
        </div>
        <div className={label}>
          <label htmlFor={`${r.id}-until`}>{t("tourism.req.validUntil")}</label>
          <DateField id={`${r.id}-until`} value={v.validUntil} min={today} max={last} onChange={(k) => set("validUntil", k)} />
        </div>
        <label className={label}>
          <span>
            {t("tourism.req.stay")}
            {optional}
          </span>
          <Input type="number" inputMode="numeric" min={0} max={365} step={1} value={v.stayDays} onChange={(e) => set("stayDays", e.target.value)} />
        </label>
      </div>
      {area("included")}
      {area("notIncluded")}
      {area("note")}
      <FormButtons label={t("tourism.req.sendEstimate")} disabled={busy || !ready} onClose={onClose} />
    </form>
  );
}
