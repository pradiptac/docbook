"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronRight, ClipboardList, Flag, MapPin, UserRound } from "lucide-react";
import type { TourismQueueItem, TourismQueueView } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate, formatDateKey } from "@/lib/format-ist";
import { HUE_TILE } from "@/lib/hues";
import { callTourism, TOURISM_STATUS_LOOK, TourismStatusPill } from "./parts";
import { DataList } from "@/components/ui/data-list/data-list";

export function DeskQueue({ initial, nextCursor, query }: { initial: TourismQueueItem[]; nextCursor: string | null; query: { view?: TourismQueueView; search?: string } }) {
  const t = useT();
  const [items, setItems] = useState(initial);
  const [cursor, setCursor] = useState(nextCursor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function more() {
    setBusy(true);
    setError(null);
    const params = new URLSearchParams({ ...query, cursor: cursor! });
    const res = await callTourism<{ cases: TourismQueueItem[]; nextCursor: string | null }>(t, "GET", `desk/cases?${params}`);
    setBusy(false);
    if (!res.ok) return setError(res.message);
    // A case that moved while paging may come twice.
    setItems((prev) => [...prev, ...res.data.cases.filter((c) => !prev.some((p) => p.id === c.id))]);
    setCursor(res.data.nextCursor);
  }

  if (!items.length) {
    return <EmptyState art={false} icon={<ClipboardList aria-hidden />} title={t("tourism.noCases")} description={t("tourism.noCasesHint")} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <DataList
        listId="coordinator-cases"
        label={t("tourism.deskNav")}
        columns={[
          { id: "reference", header: t("tourism.req.reference") },
          { id: "name", header: t("patient.name") },
          { id: "status", header: t("table.colStatus") },
          { id: "flags", header: t("table.colFlags") },
          { id: "city", header: t("tourism.dCity") },
          { id: "coordinator", header: t("tourism.coordinatorStaff") },
          { id: "received", header: t("tourism.status.SUBMITTED") },
          { id: "next", header: t("tourism.nextStep") },
          { id: "due", header: t("tourism.due") },
        ]}
        cardsClassName="flex flex-col gap-2.5"
        rows={items.map((c) => {
          const { hue, icon: Icon } = TOURISM_STATUS_LOOK[c.status];
          return {
            id: c.id,
            cells: {
              reference: {
                v: c.reference,
                node: (
                  <Link href={`/coordinator/tourism/${c.id}`} className="font-medium text-brand hover:underline">
                    {c.reference}
                  </Link>
                ),
              },
              name: { v: c.patientName },
              status: { v: t(`tourism.status.${c.status}`), node: <TourismStatusPill status={c.status} t={t} /> },
              flags: {
                v:
                  [
                    c.urgent ? t("tourism.view.urgent") : null,
                    c.overdue ? t("tourism.view.overdue") : null,
                    c.needsReassignment ? t("tourism.needsReassignment") : null,
                  ]
                    .filter(Boolean)
                    .join(", ") || null,
              },
              city: { v: c.destinationCity ?? t("tourism.cityUnsure") },
              coordinator: { v: c.coordinatorName ?? t("tourism.noCoordinator") },
              received: { v: formatDate(c.createdAt), sort: c.createdAt },
              next: { v: c.nextAction },
              due: { v: c.nextActionDue ? formatDateKey(c.nextActionDue) : null, sort: c.nextActionDue },
            },
            card: (
              <div>
                <Link
                  href={`/coordinator/tourism/${c.id}`}
                  className="uv-panel flex items-start gap-3 p-3.5 transition-shadow hover:shadow-med sm:p-4"
                >
                  <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE[hue]}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="me-1 min-w-0 truncate text-sm font-semibold">{c.patientName}</span>
                      <TourismStatusPill status={c.status} t={t} />
                      {c.urgent ? (
                        <Badge tone="danger">
                          <Flag aria-hidden />
                          {t("tourism.view.urgent")}
                        </Badge>
                      ) : null}
                      {c.overdue ? <Badge tone="warning">{t("tourism.view.overdue")}</Badge> : null}
                      {c.needsReassignment ? <Badge tone="warning">{t("tourism.needsReassignment")}</Badge> : null}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                      <span className="font-medium text-foreground">{c.reference}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" aria-hidden />
                        {c.destinationCity ?? t("tourism.cityUnsure")}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <UserRound className="size-3" aria-hidden />
                        {c.coordinatorName ?? t("tourism.noCoordinator")}
                      </span>
                      <span>{t("tourism.received", { date: formatDate(c.createdAt) })}</span>
                    </span>
                    {c.nextAction ? (
                      <span className="flex items-start gap-1.5 text-sm">
                        <CalendarClock className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                        <span className="line-clamp-2 min-w-0 break-words">
                          {c.nextAction}
                          {c.nextActionDue ? ` (${formatDateKey(c.nextActionDue)})` : ""}
                        </span>
                      </span>
                    ) : null}
                  </span>
                  <ChevronRight className="mt-2 size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </div>
            ),
          };
        })}
      />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {cursor ? (
        <button type="button" disabled={busy} className="uv-btn-secondary h-9 w-fit self-center px-4 text-sm max-md:min-h-11" onClick={() => void more()}>
          {t("tourism.more")}
        </button>
      ) : null}
    </div>
  );
}
