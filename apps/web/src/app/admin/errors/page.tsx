import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bug, CircleCheck, CreditCard, Globe, RefreshCw, Server, Settings2, type LucideIcon } from "lucide-react";
import { prisma } from "@docbook/database";
import { listAppErrors, requireRoles, siteStatus } from "@docbook/business-logic";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { formatDateTime } from "@/lib/format-ist";
import { getCurrentUserContext } from "@/lib/session";
import { ErrorStatusSelect, TestAlertButton } from "./error-actions";

export const metadata = { title: "Errors and alerts" };

const ERROR_COLUMNS: DataListColumn[] = [
  { id: "what", header: "What went wrong" },
  { id: "place", header: "Where" },
  { id: "source", header: "Part" },
  { id: "day", header: "Last 24 hours", align: "right" },
  { id: "count", header: "In total", align: "right" },
  { id: "last", header: "Last seen" },
  { id: "first", header: "First seen", hiddenByDefault: true },
  { id: "version", header: "Version", hiddenByDefault: true },
  { id: "reference", header: "Reference", hiddenByDefault: true },
  { id: "state", header: "State" },
  { id: "actions", header: "Mark as", actions: true },
];
const ALERT_COLUMNS: DataListColumn[] = [
  { id: "opened", header: "Started" },
  { id: "title", header: "Alert" },
  { id: "detail", header: "Details" },
  { id: "closed", header: "Ended" },
];
const SOURCE = { web: "Website", browser: "Browser", jobs: "Background jobs" } as const;
const STATE = { OPEN: "Open", FIXED: "Fixed", IGNORED: "Ignored" } as const;

const good = "bg-hue-mint-soft text-hue-mint";
const bad = "bg-hue-rose-soft text-hue-rose";
const warm = "bg-hue-amber-soft text-hue-amber";
const calm = "bg-hue-sky-soft text-hue-sky";
const STATE_TONE = { OPEN: warm, FIXED: good, IGNORED: calm } as const;
const BEAT_ICON: Record<string, LucideIcon> = { web: Globe, jobs: Server, sweep: RefreshCw };

function Tile({ icon: Icon, tone, label, value, sub }: { icon: LucideIcon; tone: string; label: string; value: string; sub: string }) {
  return (
    <div className="uv-panel flex items-start gap-3 p-4">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-semibold">{value}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/errors");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [s, errors] = await Promise.all([siteStatus(prisma), listAppErrors(prisma)]);
  const open = s.alerts.filter((a) => !a.closedAt);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${calm}`}>
            <Bug className="size-5" aria-hidden />
          </span>
          <div>
            <h1 className="font-heading text-3xl font-semibold tracking-tight">Errors and alerts</h1>
            <p className="text-sm text-muted-foreground">What failed on the site, and whether every part is running.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <TestAlertButton />
          <Link href="/admin/settings?section=alerts" className="uv-btn-ghost h-10 gap-2">
            <Settings2 className="size-4 text-hue-lavender" aria-hidden />
            Alert settings
          </Link>
        </div>
      </div>

      {open.map((a) => (
        <div key={a.id} role="alert" className="uv-panel flex items-start gap-3 p-4">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${bad}`}>
            <Bug className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{a.title}</p>
            <p className="text-sm text-muted-foreground">{a.detail}</p>
            <p className="text-xs text-muted-foreground">Since {formatDateTime(a.openedAt)}</p>
          </div>
        </div>
      ))}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {s.beats.map((b) => (
          <Tile
            key={b.name}
            icon={BEAT_ICON[b.name] ?? CircleCheck}
            tone={b.state === "ok" ? good : b.state === "stopped" ? bad : calm}
            label={b.label}
            value={b.state === "ok" ? "Running" : b.state === "stopped" ? "Stopped" : "Not seen yet"}
            sub={b.at ? `Last sign ${formatDateTime(b.at)}` : "No sign of life so far"}
          />
        ))}
        <Tile
          icon={Bug}
          tone={s.errorsHour ? warm : good}
          label="Errors, last hour"
          value={String(s.errorsHour)}
          sub={`${s.errorsDay} in the last 24 hours`}
        />
        <Tile
          icon={CreditCard}
          tone={s.failedHour > s.paidHour ? warm : good}
          label="Failed payments, last hour"
          value={String(s.failedHour)}
          sub={`${s.paidHour} went through`}
        />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold">Errors</h2>
        <DataList
          listId="admin-errors"
          label="Errors"
          columns={ERROR_COLUMNS}
          empty="No errors so far."
          rows={errors.map((e) => ({
            id: e.id,
            keywords: e.name,
            detail: (
              <div className="flex flex-col gap-2 text-sm">
                <p className="text-muted-foreground">
                  {[
                    e.name,
                    e.version ? `version ${e.version}` : null,
                    e.digest ? `reference ${e.digest}` : null,
                    `first seen ${formatDateTime(e.firstAt)}`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {e.stack ? (
                  <details>
                    <summary className="cursor-pointer font-medium">For the developer</summary>
                    <pre className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap break-all rounded-xl bg-muted p-3 text-xs">
                      {e.stack}
                    </pre>
                  </details>
                ) : null}
              </div>
            ),
            cells: {
              what: { v: e.message, node: <span className="line-clamp-3 max-w-sm break-words font-medium">{e.message}</span> },
              place: { v: e.place, node: <span className="break-all text-xs">{e.place}</span> },
              source: { v: SOURCE[e.source] },
              day: { v: e.last24h },
              count: { v: e.count },
              last: { v: formatDateTime(e.lastAt), sort: Date.parse(e.lastAt) },
              first: { v: formatDateTime(e.firstAt), sort: Date.parse(e.firstAt) },
              version: { v: e.version },
              reference: { v: e.digest },
              state: {
                v: STATE[e.status],
                node: <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATE_TONE[e.status]}`}>{STATE[e.status]}</span>,
              },
              actions: { v: null, node: <ErrorStatusSelect id={e.id} status={e.status} /> },
            },
          }))}
        />
        <p className="text-sm text-muted-foreground">
          No names, numbers or other personal details are kept. A fixed error opens again if it comes back; an ignored one sends no alerts.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold">Alerts sent</h2>
        <DataList
          listId="admin-site-alerts"
          label="Alerts sent"
          columns={ALERT_COLUMNS}
          empty="No alerts so far."
          rows={s.alerts.map((a) => ({
            id: a.id,
            cells: {
              opened: { v: formatDateTime(a.openedAt), sort: Date.parse(a.openedAt) },
              title: { v: a.title },
              detail: { v: a.detail },
              closed: {
                v: a.closedAt ? formatDateTime(a.closedAt) : "Still going on",
                sort: a.closedAt ? Date.parse(a.closedAt) : Number.MAX_SAFE_INTEGER,
              },
            },
          }))}
        />
      </section>
    </div>
  );
}

export default function AdminErrorsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
