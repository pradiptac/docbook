"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarRange, Pencil, Plus, Printer, Save, Trash2 } from "lucide-react";
import type { TourismPartnerRequestDto, TourismPlanDto, TourismPlanEntry, TourismPlanMoment } from "@docbook/business-logic";
import type { TourismItineraryStatus, TourismItineraryType, TourismPartnerType } from "@docbook/database";
import { DateField } from "@/components/forms/date-field";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { isShownTwice, zoneCity, zoneLabel } from "@/lib/zone-time";
import { AREA } from "./desk-case";
import { PLAN_LOOK, PlanList } from "./plan-list";
import { callTourism, TourismCard } from "./parts";

const HOME_ZONE = "Asia/Kolkata";
const TYPES = Object.keys(PLAN_LOOK) as TourismItineraryType[];
const STATUSES: TourismItineraryStatus[] = ["PLANNED", "CONFIRMED", "DONE", "CANCELLED"];
const FITS: Record<TourismPartnerType, TourismItineraryType> = {
  TRAVEL_AGENT: "TRAVEL",
  HOTEL: "STAY",
  TRANSPORT: "TRANSPORT",
  LOCAL_HELPER: "HELPER",
  INTERPRETER: "HELPER",
};

export type PlanService = Pick<TourismPartnerRequestDto, "id" | "service" | "city" | "dateFrom" | "dateTo"> & { name: string | null };

/** The trip plan on a case page. Partners never see it. */
export function TripPlan({
  caseId,
  plan,
  canEdit,
  services = [],
  zones = [],
  printHref,
}: {
  caseId: string;
  plan: TourismPlanDto;
  canEdit: boolean;
  /** Chosen partner requests an entry can belong to. */
  services?: PlanService[];
  zones?: string[];
  printHref: string;
}) {
  const t = useT();
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(e: TourismPlanEntry) {
    if (!(await confirm({ title: t("tourism.plan.removeTitle"), description: t("tourism.plan.removeBody"), confirmLabel: t("tourism.remove"), cancelLabel: t("tourism.keepIt"), destructive: true }))) return;
    const res = await callTourism(t, "DELETE", `itinerary/${e.id}`, { version: e.version });
    setError(res.ok ? null : res.message);
    router.refresh();
  }
  const close = () => setOpen(null);
  return (
    <TourismCard
      icon={CalendarRange}
      hue="sky"
      title={t("tourism.plan.title")}
      hint={t("tourism.plan.hint")}
      action={
        plan.entries.length ? (
          <Link href={printHref} className="uv-btn-ghost h-9 shrink-0 gap-1.5 px-3 text-sm max-md:min-h-11">
            <Printer className="size-4" aria-hidden />
            {t("tourism.plan.printView")}
          </Link>
        ) : undefined
      }
    >
      {dialog}
      {plan.entries.length ? (
        <PlanList
          entries={plan.entries}
          t={t}
          actions={(e) =>
            canEdit && e.source === "item" && e.version ? (
              open === e.id ? (
                // A changed version starts the form again from what is saved now.
                <PlanForm key={e.version} caseId={caseId} entry={e} services={services} zones={zones} onClose={close} />
              ) : (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  <button type="button" className="uv-btn-ghost h-8 gap-1.5 px-2.5 text-sm max-md:min-h-11" onClick={() => setOpen(e.id)}>
                    <Pencil className="size-3.5" aria-hidden />
                    {t("tourism.edit")}
                  </button>
                  <button type="button" className="uv-btn-ghost h-8 gap-1.5 px-2.5 text-sm max-md:min-h-11" onClick={() => void remove(e)}>
                    <Trash2 className="size-3.5" aria-hidden />
                    {t("tourism.remove")}
                  </button>
                </div>
              )
            ) : null
          }
        />
      ) : open !== "new" ? (
        <p className="text-sm text-muted-foreground">{t("tourism.plan.empty")}</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {canEdit && open === "new" ? (
        <div className="rounded-2xl border border-border bg-card/60 p-3.5">
          <PlanForm caseId={caseId} entry={null} services={services} zones={zones} onClose={close} />
        </div>
      ) : canEdit ? (
        <button type="button" className="uv-btn-primary h-9 w-fit gap-1.5 px-3.5 text-sm max-md:min-h-11" onClick={() => setOpen("new")}>
          <Plus className="size-4" aria-hidden />
          {t("tourism.plan.add")}
        </button>
      ) : null}
    </TourismCard>
  );
}

type Moment = { day: string; time: string; zone: string; twice: "first" | "second" | null };
const toMoment = (m: TourismPlanMoment): Moment => ({ day: m.local.slice(0, 10), time: m.local.slice(11, 16), zone: m.zone, twice: m.twice });
const localOf = (m: Moment) => `${m.day}T${m.time}`;
const isTwice = (m: Moment) => Boolean(m.day && m.time) && isShownTwice(localOf(m), m.zone);

function PlanForm({ caseId, entry, services, zones, onClose }: { caseId: string; entry: TourismPlanEntry | null; services: PlanService[]; zones: string[]; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [v, setV] = useState({
    type: entry?.type ?? ("TRAVEL" as TourismItineraryType),
    status: entry?.status ?? ("PLANNED" as TourismItineraryStatus),
    title: entry?.title ?? "",
    place: entry?.place ?? "",
    note: entry?.note ?? "",
    service: entry?.service?.requestId ?? "",
  });
  const [start, setStart] = useState<Moment>(entry ? toMoment(entry.start) : { day: "", time: "", zone: HOME_ZONE, twice: null });
  const [end, setEnd] = useState<Moment | null>(entry?.end ? toMoment(entry.end) : null);
  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => setV((now) => ({ ...now, [key]: value }));
  // A service that no longer stands can stay on the entry it was put on.
  const kept = entry?.service && !services.some((s) => s.id === entry.service!.requestId) ? entry.service : null;

  function pickService(id: string) {
    const s = services.find((x) => x.id === id);
    if (!s) return set("service", id);
    setV((now) => ({ ...now, service: id, type: now.title ? now.type : FITS[s.service], title: now.title || (s.name ?? t(`tourism.partner.type.${s.service}`)), place: now.place || (s.city ?? "") }));
    if (!start.day && s.dateFrom) setStart({ ...start, day: s.dateFrom });
    if (!end && s.dateTo && s.dateTo !== s.dateFrom) setEnd({ day: s.dateTo, time: "", zone: start.zone, twice: null });
  }

  const ok = (m: Moment) => Boolean(m.day && m.time) && (!isTwice(m) || m.twice !== null);
  const ready = Boolean(v.title.trim()) && ok(start) && (!end || ok(end));
  const send = (m: Moment) => ({ local: localOf(m), zone: m.zone, twice: isTwice(m) ? m.twice : null });

  async function submit() {
    setBusy(true);
    setError(null);
    const body = { type: v.type, status: v.status, title: v.title, place: v.place, note: v.note, partnerRequestId: v.service || null, start: send(start), end: end ? send(end) : null };
    const res = entry
      ? await callTourism(t, "PUT", `itinerary/${entry.id}`, { ...body, version: entry.version })
      : await callTourism(t, "POST", `cases/${caseId}/itinerary`, { ...body, idempotencyKey }, "tourism.plan.eMax");
    setBusy(false);
    if (res.ok) onClose();
    else setError(res.message);
    router.refresh();
  }
  const label = "flex min-w-0 flex-col gap-1.5 text-sm font-medium";
  const field = "uv-field h-10 text-sm max-md:min-h-11";
  const optional = <span className="font-normal text-muted-foreground"> ({t("tourism.req.optional")})</span>;
  return (
    <form
      className="flex flex-col gap-3.5 pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {services.length || kept ? (
        <label className={label}>
          {t("tourism.plan.service")}
          <select className={field} value={v.service} onChange={(e) => pickService(e.target.value)}>
            <option value="">{t("tourism.plan.none")}</option>
            {kept ? <option value={kept.requestId}>{kept.name ?? t(`tourism.partner.type.${kept.type}`)}</option> : null}
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {[s.name ?? t(`tourism.partner.type.${s.service}`), s.city].filter(Boolean).join(" · ")}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className={label}>
          {t("tourism.plan.fType")}
          <select className={field} value={v.type} onChange={(e) => set("type", e.target.value as TourismItineraryType)}>
            {TYPES.map((k) => (
              <option key={k} value={k}>
                {t(`tourism.plan.type.${k}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("tourism.plan.fStatus")}
          <select className={field} value={v.status} onChange={(e) => set("status", e.target.value as TourismItineraryStatus)}>
            {STATUSES.map((k) => (
              <option key={k} value={k}>
                {t(`tourism.plan.status.${k}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("tourism.plan.fTitle")}
          <Input value={v.title} maxLength={120} onChange={(e) => set("title", e.target.value)} />
        </label>
        <label className={label}>
          <span>
            {t("tourism.plan.fPlace")}
            {optional}
          </span>
          <Input value={v.place} maxLength={160} onChange={(e) => set("place", e.target.value)} />
        </label>
      </div>
      <MomentFields
        title={t("tourism.plan.start")}
        value={start}
        zones={zones}
        onChange={(m) => {
          // The end follows the zone of the start until it gets its own.
          if (end && end.zone === start.zone && m.zone !== start.zone && !entry && v.type !== "TRAVEL") setEnd({ ...end, zone: m.zone });
          setStart(m);
        }}
      />
      {end ? (
        <MomentFields title={t("tourism.plan.end")} value={end} zones={zones} min={start.day} onChange={setEnd} onRemove={() => setEnd(null)} />
      ) : (
        <button type="button" className="uv-btn-ghost h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => setEnd({ day: start.day, time: "", zone: start.zone, twice: null })}>
          <Plus className="size-4" aria-hidden />
          {t("tourism.plan.addEnd")}
        </button>
      )}
      <label className={label}>
        <span>
          {t("tourism.req.note")}
          {optional}
        </span>
        <textarea className={AREA} maxLength={500} value={v.note} onChange={(e) => set("note", e.target.value)} />
        <span className="text-xs font-normal text-muted-foreground">{t("tourism.plan.helperHint")}</span>
      </label>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || !ready} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
          <Save className="size-4" aria-hidden />
          {t("tourism.save")}
        </button>
        <button type="button" className="uv-btn-ghost h-10 px-4 text-sm max-md:min-h-11" onClick={onClose}>
          {t("common.cancel")}
        </button>
      </div>
    </form>
  );
}

function MomentFields({ title, value, zones, min, onChange, onRemove }: { title: string; value: Moment; zones: string[]; min?: string; onChange: (m: Moment) => void; onRemove?: () => void }) {
  const t = useT();
  const twice = isTwice(value);
  const name = (part: string) => `${title}: ${part}`;
  const label = "flex min-w-0 flex-col gap-1 text-xs text-muted-foreground";
  return (
    <fieldset className="flex flex-col gap-2 rounded-xl bg-muted/50 p-3">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <legend className="contents text-sm font-medium">{title}</legend>
        {onRemove ? (
          <button type="button" className="text-xs font-medium text-brand max-md:min-h-11" onClick={onRemove}>
            {t("tourism.plan.removeEnd")}
          </button>
        ) : null}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className={label}>
          <span aria-hidden>{t("tourism.plan.date")}</span>
          <DateField aria-label={name(t("tourism.plan.date"))} value={value.day} min={min} onChange={(day) => onChange({ ...value, day, twice: null })} />
        </div>
        <label className={label}>
          <span aria-hidden>{t("tourism.plan.time")}</span>
          <input
            type="time"
            aria-label={name(t("tourism.plan.time"))}
            className="uv-field h-10 text-sm tabular-nums max-md:min-h-11"
            value={value.time}
            onChange={(e) => onChange({ ...value, time: e.target.value.slice(0, 5), twice: null })}
          />
        </label>
        <label className={label}>
          <span aria-hidden>{t("tourism.plan.zone")}</span>
          <select aria-label={name(t("tourism.plan.zone"))} className="uv-field h-10 text-sm max-md:min-h-11" value={value.zone} onChange={(e) => onChange({ ...value, zone: e.target.value, twice: null })}>
            {(zones.includes(value.zone) ? zones : [value.zone, ...zones])
              .map((z) => [zoneCity(z), z] as const)
              .sort((a, b) => a[0].localeCompare(b[0], "en"))
              .map(([, z]) => (
                <option key={z} value={z}>
                  {zoneLabel(z)}
                </option>
              ))}
          </select>
        </label>
      </div>
      {twice ? (
        <div className="flex flex-col gap-1 text-sm" role="radiogroup" aria-label={t("tourism.plan.twice")}>
          <p>{t("tourism.plan.twice")}</p>
          <div className="flex flex-wrap gap-4">
            {(["first", "second"] as const).map((k) => (
              <label key={k} className="flex min-h-9 cursor-pointer items-center gap-2 max-md:min-h-11">
                <input type="radio" className="size-4 accent-brand" checked={value.twice === k} onChange={() => onChange({ ...value, twice: k })} />
                {t(`tourism.plan.${k}`)}
              </label>
            ))}
          </div>
        </div>
      ) : null}
    </fieldset>
  );
}
