import type { ReactNode } from "react";
import {
  CircleCheck,
  CirclePause,
  CircleX,
  ClipboardCheck,
  Inbox,
  ListChecks,
  Phone,
  Plane,
  Search,
  ShieldAlert,
  Stethoscope,
  type LucideIcon,
  UserRoundCheck,
} from "lucide-react";
import type { TourismStatus } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { formatDateKey } from "@/lib/format-ist";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

type T = (key: MessageKey, params?: Record<string, string | number>) => string;

export const TOURISM_STATUS_LOOK: Record<TourismStatus, { hue: Hue; icon: LucideIcon }> = {
  SUBMITTED: { hue: "sky", icon: Inbox },
  TRIAGE: { hue: "lavender", icon: Search },
  PROVIDER_MATCHING: { hue: "amber", icon: Stethoscope },
  OPTIONS_READY: { hue: "peach", icon: ListChecks },
  CONFIRMED: { hue: "teal", icon: ClipboardCheck },
  IN_PROGRESS: { hue: "mint", icon: Plane },
  CLOSED: { hue: "teal", icon: CircleCheck },
  PAUSED: { hue: "amber", icon: CirclePause },
  CANCELLED: { hue: "rose", icon: CircleX },
};

export function TourismStatusPill({ status, t }: { status: TourismStatus; t: T }) {
  const { hue, icon: Icon } = TOURISM_STATUS_LOOK[status];
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", HUE_TILE[hue])}>
      <Icon className="size-3.5" aria-hidden />
      {t(`tourism.status.${status}`)}
    </span>
  );
}

/** Icon beside the heading, then the content. */
export function TourismCard({
  icon: Icon,
  hue,
  title,
  hint,
  action,
  children,
  className,
}: {
  icon: LucideIcon;
  hue: Hue;
  title: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("uv-panel flex min-w-0 flex-col gap-3 p-4 sm:p-5", className)}>
      <div className="flex items-center gap-3">
        <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-2xl", HUE_TILE[hue])}>
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">{title}</h2>
          {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** The admin's limit on open trips is reached: no form, and what still works. */
export function TourismIntakeFull({ t }: { t: T }) {
  return (
    <p className="flex items-start gap-3 rounded-2xl bg-hue-amber-soft p-4 text-sm">
      <CirclePause className="mt-0.5 size-5 shrink-0 text-hue-amber" aria-hidden />
      <span className="min-w-0">{t("tourism.intakeFull")}</span>
    </p>
  );
}

/** An admin signed in as the patient cannot write a request for them. */
export function TourismOnlyPatient({ t }: { t: T }) {
  return (
    <p className="flex items-start gap-3 rounded-2xl bg-hue-sky-soft p-4 text-sm">
      <UserRoundCheck className="mt-0.5 size-5 shrink-0 text-hue-sky" aria-hidden />
      <span className="min-w-0">{t("tourism.onlyPatientForm")}</span>
    </p>
  );
}

/** The usual path of a case. A paused or cancelled one stays where it was. */
export function TourismStepper({ steps, status, at, t }: { steps: TourismStatus[]; status: TourismStatus; at: TourismStatus; t: T }) {
  const current = Math.max(steps.indexOf(at), 0);
  const stopped = status === "PAUSED" || status === "CANCELLED";
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex items-start" aria-label={t("tourism.progress")}>
        {steps.map((step, i) => {
          const { hue, icon: Icon } = TOURISM_STATUS_LOOK[step];
          const done = i < current || status === "CLOSED";
          const here = i === current;
          return (
            <li key={step} aria-current={here ? "step" : undefined} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
              <span className="flex w-full items-center justify-center md:gap-1">
                <span className={cn("hidden h-1 flex-1 rounded-e-full md:block", i === 0 ? "bg-transparent" : i <= current ? "bg-brand" : "bg-muted")} aria-hidden />
                <span
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-full",
                    done || here ? HUE_TILE[hue] : "bg-muted text-muted-foreground",
                    here && !stopped && "ring-2 ring-brand",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className={cn("hidden h-1 flex-1 rounded-s-full md:block", i === steps.length - 1 ? "bg-transparent" : i < current ? "bg-brand" : "bg-muted")} aria-hidden />
              </span>
              <span className={cn("hidden text-xs leading-4 md:block", here ? "font-semibold" : "text-muted-foreground")}>{t(`tourism.status.${step}`)}</span>
              <span className="sr-only md:hidden">{t(`tourism.status.${step}`)}</span>
            </li>
          );
        })}
      </ol>
      <p className="text-sm font-medium md:hidden" aria-hidden>
        {stopped ? t(`tourism.status.${status}`) : `${t("tourism.stepOf", { n: current + 1, total: steps.length })}: ${t(`tourism.status.${at}`)}`}
      </p>
    </div>
  );
}

export function travelWindow(t: T, from: string | null, to: string | null): string | null {
  if (from && to) return from === to ? formatDateKey(from) : `${formatDateKey(from)} - ${formatDateKey(to)}`;
  if (from) return t("tourism.fromDate", { date: formatDateKey(from) });
  if (to) return t("tourism.untilDate", { date: formatDateKey(to) });
  return null;
}

/** Label and value, side by side from sm. */
export function TourismFacts({ rows }: { rows: { icon: LucideIcon; label: string; value: ReactNode; wide?: boolean }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {rows.map(({ icon: Icon, label, value, wide }) => (
        <div key={label} className={cn("flex min-w-0 items-start gap-2.5", wide && "sm:col-span-2")}>
          <Icon className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <div className="min-w-0 flex-1">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm break-words whitespace-pre-line">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

/** Who decides what, and what to do in an emergency. */
export function TourismNotices({ t }: { t: T }) {
  return (
    <aside className="flex flex-col gap-2 rounded-2xl border border-border bg-card/70 p-3.5 text-sm sm:flex-row sm:items-center sm:gap-4">
      <p className="flex min-w-0 flex-1 items-start gap-2.5">
        <Stethoscope className="mt-0.5 size-4 shrink-0 text-hue-teal" aria-hidden />
        <span>{t("tourism.careNotice")}</span>
      </p>
      <p className="flex min-w-0 flex-1 items-start gap-2.5">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-hue-rose" aria-hidden />
        <span>{t("tourism.emergencyNotice")}</span>
      </p>
      <a href="tel:112" className="uv-btn-secondary h-9 shrink-0 gap-1.5 px-3 text-sm max-md:min-h-11">
        <Phone className="size-4" aria-hidden />
        {t("tourism.call112")}
      </a>
    </aside>
  );
}

const ERROR_KEY: Partial<Record<string, MessageKey>> = {
  RATE_LIMITED: "tourism.eRate",
  INVALID_STATE: "tourism.eChanged",
  REFUND_CHANGED: "tourism.eRefundChanged",
  ALREADY_PAID: "tourism.eChanged",
  VALIDATION_ERROR: "tourism.eCheck",
  ALREADY_SHARED: "tourism.consent.already",
  ALREADY_ASKED: "tourism.req.eAsked",
  ALREADY_CHOSEN: "tourism.req.eChosen",
  ALREADY_LINKED: "tourism.req.eLinked",
  BOOKING_NOT_FOUND: "tourism.req.eBooking",
  OPTION_EXPIRED: "tourism.req.eExpired",
  PROVIDER_UNAVAILABLE: "tourism.req.unavailable",
  PRIVATE_DETAILS: "tourism.partner.ePrivate",
  TYPE_CLOSED: "tourism.partner.closedType",
  CITY_NOT_OPEN: "tourism.eCityClosed",
  INTAKE_FULL: "tourism.intakeFull",
  CHECKED_DETAILS: "tourism.partner.checkedHint",
  FILE_TOO_LARGE: "tourism.partner.eBig",
  INVALID_FILE_TYPE: "tourism.partner.eFile",
  TIME_SKIPPED: "tourism.plan.eSkipped",
  TIME_TWICE: "tourism.plan.twice",
  END_BEFORE_START: "tourism.plan.eEnd",
};

export type TourismResult<R> = { ok: true; data: R } | { ok: false; code: string; message: string };

/** Calls the API and turns its error code into a message in the person's language. */
export async function callTourism<R = { ok: true }>(
  t: T,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  /** What the limit is on this call. */
  limitKey?: MessageKey,
): Promise<TourismResult<R>> {
  let code = "";
  try {
    const res = await fetch(`/api/v1/tourism/${path}`, {
      method,
      cache: "no-store",
      ...(body === undefined ? {} : body instanceof FormData ? { body } : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    const data = (await res.json().catch(() => null)) as (R & { code?: string }) | null;
    if (res.ok) return { ok: true, data: data as R };
    code = data?.code ?? "";
  } catch {
    // Offline or the server did not answer.
  }
  const key = code === "LIMIT_REACHED" ? limitKey : ERROR_KEY[code];
  return { ok: false, code, message: t(key ?? "tourism.eGeneric") };
}
