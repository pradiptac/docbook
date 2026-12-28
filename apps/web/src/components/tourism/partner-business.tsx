"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Clock, Download, FileCheck2, Info, Paperclip, Pencil, Save, Send, Store, Trash2, Undo2, X } from "lucide-react";
import type { TourismPartnerDocumentKind, TourismPartnerDto } from "@docbook/business-logic";
import type { TourismPartnerType } from "@docbook/database";
import { LOCALE_LABELS, LOCALES } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { AREA, useSave } from "./desk-case";
import { PartnerFacts } from "./partner-facts";
import { PartnerStatePill } from "./partner-parts";
import { callTourism, TourismCard, type TourismResult } from "./parts";

/** One business: apply with documents, then keep the contact details current. */
export function PartnerBusiness({
  partner,
  types,
  cities,
  kinds,
  maxDocuments,
}: {
  partner: TourismPartnerDto | null;
  /** Kinds that can apply now. */
  types: TourismPartnerType[];
  cities: string[];
  kinds: readonly TourismPartnerDocumentKind[];
  maxDocuments: number;
}) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  const status = partner?.status ?? "DRAFT";
  const canEdit = status === "DRAFT" || status === "REFUSED" || status === "APPROVED";
  const applying = status === "DRAFT" || status === "REFUSED";
  // An approved business reads its details first.
  const [editing, setEditing] = useState(applying);

  async function remove() {
    if (await confirm({ title: t("tourism.partner.deleteTitle"), description: t("tourism.partner.deleteBody"), confirmLabel: t("tourism.partner.deleteApp"), cancelLabel: t("tourism.keepIt"), destructive: true })) {
      await save(callTourism(t, "DELETE", "partner"));
    }
  }
  const HINT = { DRAFT: null, SUBMITTED: "tourism.partner.waiting", APPROVED: "tourism.partner.approvedHint", REFUSED: "tourism.partner.refusedHint", SUSPENDED: "tourism.partner.suspendedHint" } as const;
  const hint = HINT[status];
  return (
    <div className="grid items-start gap-5 lg:grid-cols-5">
      {dialog}
      <div className="flex min-w-0 flex-col gap-5 lg:col-span-3">
        {partner && hint ? (
          <section className={`flex flex-col gap-2 rounded-2xl px-4 py-3 text-sm ${status === "APPROVED" ? "bg-hue-mint-soft" : status === "SUBMITTED" ? "bg-hue-amber-soft" : "bg-hue-rose-soft"}`}>
            <p className="flex items-start gap-2.5">
              {status === "APPROVED" ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-hue-mint" aria-hidden /> : <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />}
              {t(hint)}
            </p>
            {partner.reason ? (
              <p className="ps-6.5 break-words whitespace-pre-line">
                <span className="font-medium">{t("tourism.reason")}:</span> {partner.reason}
              </p>
            ) : null}
          </section>
        ) : null}
        <TourismCard
          icon={Store}
          hue="amber"
          title={partner?.businessName ?? t("tourism.partner.bizTitle")}
          action={
            partner ? (
              <span className="flex flex-wrap items-center justify-end gap-2">
                <PartnerStatePill status={status} t={t} />
                {canEdit && !editing ? (
                  <button type="button" className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => setEditing(true)}>
                    <Pencil className="size-4" aria-hidden />
                    {t("tourism.edit")}
                  </button>
                ) : null}
              </span>
            ) : undefined
          }
        >
          {canEdit && editing ? (
            <BusinessForm key={status} partner={partner} types={types} cities={cities} onClose={applying ? undefined : () => setEditing(false)} />
          ) : partner ? (
            <PartnerFacts partner={partner} t={t} />
          ) : null}
        </TourismCard>
        {alert}
        {status === "SUBMITTED" ? (
          <button type="button" disabled={busy} className="uv-btn-secondary h-10 w-fit gap-1.5 px-4 text-sm max-md:min-h-11" onClick={() => void save(callTourism(t, "DELETE", "partner/submission"))}>
            <Undo2 className="size-4" aria-hidden />
            {t("tourism.partner.takeBackApp")}
          </button>
        ) : null}
        {partner && status === "DRAFT" && partner.submissions === 0 ? (
          <button type="button" disabled={busy} className="uv-btn-ghost h-10 w-fit gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void remove()}>
            <Trash2 className="size-4" aria-hidden />
            {t("tourism.partner.deleteApp")}
          </button>
        ) : null}
      </div>
      {partner ? (
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <Documents partner={partner} kinds={kinds} max={maxDocuments} canChange={applying} />
          {applying ? (
            <TourismCard icon={Send} hue="teal" title={t("tourism.partner.submit")} hint={t("tourism.partner.submitHint")}>
              {partner.documents.length ? null : <p className="text-sm text-muted-foreground">{t("tourism.partner.needDoc")}</p>}
              <button
                type="button"
                disabled={busy || !partner.documents.length}
                className="uv-btn-primary h-10 w-fit gap-1.5 px-4 text-sm max-md:min-h-11"
                onClick={() => void save(callTourism(t, "POST", "partner/submission", undefined, "tourism.partner.eSubmissions"))}
              >
                <Send className="size-4" aria-hidden />
                {t("tourism.partner.submit")}
              </button>
            </TourismCard>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Chosen ones as chips, the others in a list. */
function Picker({ id, label, value, options, onChange }: { id: string; label: string; value: string[]; options: { value: string; label: string }[]; onChange: (next: string[]) => void }) {
  const t = useT();
  const nameOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  return (
    <div className="flex flex-col gap-1.5 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="uv-field h-10 text-sm max-md:min-h-11" value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])}>
        <option value="">{t("tourism.choose")}</option>
        {options
          .filter((o) => !value.includes(o.value))
          .map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
      </select>
      {value.length ? (
        <ul className="flex flex-wrap gap-1.5 pt-0.5">
          {value.map((v) => (
            <li key={v} className="inline-flex h-8 items-center gap-1 rounded-full bg-hue-sky-soft ps-3 pe-1 text-xs max-md:h-11">
              {nameOf(v)}
              <button
                type="button"
                className="inline-flex size-7 items-center justify-center rounded-full hover:bg-card max-md:size-10"
                aria-label={`${t("tourism.remove")}: ${nameOf(v)}`}
                onClick={() => onChange(value.filter((x) => x !== v))}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function BusinessForm({ partner, types, cities, onClose }: { partner: TourismPartnerDto | null; types: TourismPartnerType[]; cities: string[]; onClose?: () => void }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const [done, setDone] = useState(false);
  const [v, setV] = useState({
    type: partner?.type ?? types[0] ?? "TRAVEL_AGENT",
    businessName: partner?.businessName ?? "",
    contactName: partner?.contactName ?? "",
    phone: partner?.phone ?? "",
    email: partner?.email ?? "",
    cities: partner?.cities ?? [],
    languages: partner?.languages ?? [],
    about: partner?.about ?? "",
    registration: partner?.registration ?? "",
  });
  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => {
    setDone(false);
    setV((now) => ({ ...now, [key]: value }));
  };
  const checked = partner?.status === "APPROVED";
  const choices = types.includes(v.type) ? types : [v.type, ...types];
  const ready = Boolean(v.businessName.trim() && v.contactName.trim() && v.phone.trim() && v.cities.length && v.languages.length);
  const label = "flex flex-col gap-1.5 text-sm font-medium";
  const optional = <span className="font-normal text-muted-foreground"> ({t("tourism.req.optional")})</span>;
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        void save(callTourism(t, "PUT", "partner", v)).then((ok) => {
          setDone(ok);
          if (ok) onClose?.();
        });
      }}
    >
      {checked ? <p className="text-xs text-muted-foreground">{t("tourism.partner.checkedHint")}</p> : null}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className={label}>
          {t("tourism.partner.fType")}
          <select className="uv-field h-10 text-sm max-md:min-h-11" disabled={checked} value={v.type} onChange={(e) => set("type", e.target.value as TourismPartnerType)}>
            {choices.map((k) => (
              <option key={k} value={k}>
                {t(`tourism.partner.type.${k}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("tourism.partner.fName")}
          <Input value={v.businessName} disabled={checked} maxLength={120} onChange={(e) => set("businessName", e.target.value)} />
        </label>
        <label className={label}>
          {t("tourism.partner.fContact")}
          <Input value={v.contactName} maxLength={80} autoComplete="name" onChange={(e) => set("contactName", e.target.value)} />
        </label>
        <label className={label}>
          {t("tourism.fPhone")}
          <Input type="tel" value={v.phone} maxLength={40} autoComplete="tel" placeholder="+91 98765 43210" onChange={(e) => set("phone", e.target.value)} />
        </label>
        <label className={label}>
          <span>
            {t("tourism.fEmail")}
            {optional}
          </span>
          <Input type="email" value={v.email} maxLength={254} autoComplete="email" onChange={(e) => set("email", e.target.value)} />
        </label>
        <label className={label}>
          <span>
            {t("tourism.partner.fRegistration")}
            {optional}
          </span>
          <Input value={v.registration} disabled={checked} maxLength={120} onChange={(e) => set("registration", e.target.value)} />
        </label>
        <Picker id="partner-cities" label={t("tourism.partner.fCities")} value={v.cities} options={cities.map((c) => ({ value: c, label: c }))} onChange={(next) => set("cities", next)} />
        <Picker
          id="partner-languages"
          label={t("tourism.partner.fLanguages")}
          value={v.languages}
          options={LOCALES.map((l) => ({ value: l, label: LOCALE_LABELS[l].native }))}
          onChange={(next) => set("languages", next)}
        />
      </div>
      <label className={label}>
        <span>
          {t("tourism.partner.fAbout")}
          {optional}
        </span>
        <textarea className={AREA} maxLength={600} value={v.about} onChange={(e) => set("about", e.target.value)} />
      </label>
      {alert}
      <p aria-live="polite" className="text-sm text-success empty:hidden">
        {done ? t("tourism.partner.saved") : null}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || !ready} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
          <Save className="size-4" aria-hidden />
          {t("tourism.save")}
        </button>
        {onClose ? (
          <button type="button" className="uv-btn-ghost h-10 px-4 text-sm max-md:min-h-11" onClick={onClose}>
            {t("common.cancel")}
          </button>
        ) : null}
      </div>
    </form>
  );
}

function Documents({ partner, kinds, max, canChange }: { partner: TourismPartnerDto; kinds: readonly TourismPartnerDocumentKind[]; max: number; canChange: boolean }) {
  const t = useT();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<TourismPartnerDocumentKind>(kinds[0]!);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(work: Promise<TourismResult<unknown>>) {
    setBusy(true);
    setError(null);
    const res = await work;
    setBusy(false);
    if (!res.ok) setError(res.message);
    router.refresh();
  }
  function upload(file: File) {
    const form = new FormData();
    form.set("file", file);
    form.set("kind", kind);
    void run(callTourism(t, "POST", "partner/documents", form, "tourism.partner.eDocs"));
  }
  return (
    <TourismCard icon={FileCheck2} hue="lavender" title={t("tourism.partner.docs")} hint={t("tourism.partner.docsHint")}>
      {partner.documents.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {partner.documents.map((d) => (
            <li key={d.id} className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0">
              <Paperclip className="size-4 shrink-0 text-hue-lavender" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{d.fileName}</span>
                <span className="block text-xs text-muted-foreground">{t(`tourism.partner.docKind.${d.kind}`)}</span>
              </span>
              <a href={`/api/v1/tourism/partner/documents/${d.id}`} download className="inline-flex size-9 items-center justify-center rounded-full text-brand hover:bg-muted max-md:size-11" aria-label={`${t("tourism.partner.download")}: ${d.fileName}`}>
                <Download className="size-4" aria-hidden />
              </a>
              {canChange ? (
                <button
                  type="button"
                  disabled={busy}
                  className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted max-md:size-11"
                  aria-label={`${t("tourism.remove")}: ${d.fileName}`}
                  onClick={() => void run(callTourism(t, "DELETE", `partner/documents/${d.id}`))}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("tourism.partner.noDocs")}</p>
      )}
      {canChange && partner.documents.length < max ? (
        <div className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
          <label className="flex min-w-0 flex-1 basis-44 flex-col gap-1.5 text-sm font-medium">
            {t("tourism.partner.fDoc")}
            <select className="uv-field h-10 text-sm max-md:min-h-11" value={kind} onChange={(e) => setKind(e.target.value as TourismPartnerDocumentKind)}>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {t(`tourism.partner.docKind.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <input
            ref={input}
            type="file"
            className="sr-only"
            tabIndex={-1}
            aria-label={t("tourism.partner.addDoc")}
            accept="application/pdf,image/jpeg,image/png"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
          <button type="button" disabled={busy} className="uv-btn-secondary h-10 gap-1.5 px-4 text-sm max-md:min-h-11" onClick={() => input.current?.click()}>
            <Paperclip className="size-4" aria-hidden />
            {busy ? t("tourism.saving") : t("tourism.partner.addDoc")}
          </button>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}
    </TourismCard>
  );
}
