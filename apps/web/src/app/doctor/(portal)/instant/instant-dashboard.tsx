"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Clock, Loader2, MessageCircle, Power, Users, Zap } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { inr, istDateTime, istTime } from "@/components/consult/format";
import { DataList } from "@/components/ui/data-list/data-list";

type Item = {
  id: string;
  status: string;
  topic: string;
  speciality: string;
  symptoms: string | null;
  feePaise: number;
  doctorSharePaise: number;
  patientName: string;
  forFamily: boolean;
  queuedAt: string | null;
  expiresAt: string | null;
  followUpUntil: string | null;
  lastMessage: { body: string; fromDoctor: boolean; at: string } | null;
  unread: number;
};

export type QueueData = {
  settings: {
    enabled: boolean;
    online: boolean;
    onlineUntil: string | null;
    startMin: number | null;
    endMin: number | null;
    minFeePaise: number | null;
    followUpFreeDays: number;
    approved: boolean;
    specialities: string[];
  };
  queue: Item[];
  active: Item[];
  followUps: Item[];
};

const ONLINE_HOURS = [1, 2, 4, 8, 12];
const MIN_FEES = [null, 19_900, 29_900, 39_900, 49_900, 69_900, 99_900];
const FOLLOW_UP_DAYS = [0, 3, 5, 7, 10, 14, 30];
const HOURS = Array.from({ length: 24 }, (_, h) => h * 60);
const hourLabel = (m: number) => {
  const h = Math.floor(m / 60);
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
};

/** Doctor's instant consult desk: online switch, preferences, waiting queue, active chats. Polls every 5 s. */
export function InstantDashboard({ initial }: { initial: QueueData }) {
  const t = useT();
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [hours, setHours] = useState(4);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const s = data.settings;

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/doctors/me/instant-consults", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setData((await res.json()) as QueueData);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 5000);
    return () => window.clearInterval(id);
  }, [load]);

  async function save(patch: Record<string, unknown>, key: string) {
    setBusy(key);
    setNotice(null);
    const res = await fetch("/api/v1/doctors/me/instant-consults/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(null);
    if (!res?.ok) {
      setNotice(body?.message ?? "Could not save.");
      return;
    }
    setData((d) => ({ ...d, settings: body as QueueData["settings"] }));
    void load();
  }

  async function accept(id: string) {
    setBusy(id);
    setNotice(null);
    const res = await fetch(`/api/v1/consults/${id}/accept`, { method: "POST" }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(null);
    if (!res?.ok) {
      setNotice(res?.status === 409 && body?.code === "ALREADY_TAKEN" ? t("consult.dTaken") : (body?.message ?? "Could not accept."));
      void load();
      return;
    }
    router.push(`/doctor/instant/${id}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="uv-panel flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex size-11 items-center justify-center rounded-full ${
              s.online ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200" : "bg-muted text-muted-foreground"
            }`}
          >
            <Power className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">{s.online ? t("consult.dOnline") : t("consult.dOffline")}</span>
            <span className="text-xs text-muted-foreground">
              {s.online && s.onlineUntil ? t("consult.dUntil", { time: istTime(s.onlineUntil) }) : s.specialities.join(", ") || "—"}
            </span>
          </div>
          {s.online ? (
            <button type="button" disabled={busy !== null} onClick={() => void save({ onlineHours: 0 }, "online")} className="uv-btn-secondary h-9 px-4 text-sm">
              {t("consult.dGoOffline")}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <select aria-label="Hours online" value={hours} onChange={(e) => setHours(Number(e.target.value))} className="uv-input h-9 w-auto" disabled={!s.enabled}>
                {ONLINE_HOURS.map((h) => (
                  <option key={h} value={h}>
                    {h} {h === 1 ? "hour" : "hours"}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy !== null || !s.enabled || !s.approved}
                onClick={() => void save({ onlineHours: hours }, "online")}
                className="uv-btn-primary h-9 gap-1.5 px-4 text-sm disabled:opacity-50"
              >
                {busy === "online" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Zap className="size-4" aria-hidden />}
                {t("consult.dGoOnline")}
              </button>
            </div>
          )}
        </div>
        {!s.approved ? <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-foreground dark:bg-amber-400/10 dark:text-amber-200">{t("consult.dNeedsApproval")}</p> : null}

        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={s.enabled}
              disabled={busy !== null}
              onChange={(e) => void save({ enabled: e.target.checked }, "enabled")}
              className="size-4 accent-[var(--db-brand)]"
            />
            {t("consult.dOptIn")}
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t("consult.dMinFee")}
            <select
              value={s.minFeePaise ?? ""}
              disabled={busy !== null}
              onChange={(e) => void save({ minFeePaise: e.target.value ? Number(e.target.value) : null }, "fee")}
              className="uv-input h-9 text-sm text-foreground"
            >
              {MIN_FEES.map((f) => (
                <option key={f ?? "any"} value={f ?? ""}>
                  {f == null ? t("consult.dAnyPrice") : inr(f)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t("consult.dHours")}
            <div className="flex gap-1.5">
              <select
                aria-label="From"
                value={s.startMin ?? ""}
                disabled={busy !== null}
                onChange={(e) =>
                  void save(
                    e.target.value ? { startMin: Number(e.target.value), endMin: s.endMin ?? 21 * 60 } : { startMin: null, endMin: null },
                    "hours",
                  )
                }
                className="uv-input h-9 min-w-0 flex-1 text-sm text-foreground"
              >
                <option value="">{t("consult.dAnyTime")}</option>
                {HOURS.map((m) => (
                  <option key={m} value={m}>
                    {hourLabel(m)}
                  </option>
                ))}
              </select>
              {s.startMin != null ? (
                <select
                  aria-label="To"
                  value={s.endMin ?? ""}
                  disabled={busy !== null}
                  onChange={(e) => void save({ endMin: Number(e.target.value) }, "hours")}
                  className="uv-input h-9 min-w-0 flex-1 text-sm text-foreground"
                >
                  {HOURS.map((m) => (
                    <option key={m} value={m}>
                      {hourLabel(m)}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          </div>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t("consult.dFollowUpDays")}
            <select
              value={s.followUpFreeDays}
              disabled={busy !== null}
              onChange={(e) => void save({ followUpFreeDays: Number(e.target.value) }, "followup")}
              className="uv-input h-9 text-sm text-foreground"
            >
              {FOLLOW_UP_DAYS.map((d) => (
                <option key={d} value={d}>
                  {d === 0 ? t("consult.dOff") : t("consult.dDays", { n: d })}
                </option>
              ))}
            </select>
          </label>
        </div>
        {notice ? (
          <p role="status" className="text-sm text-destructive">
            {notice}
          </p>
        ) : null}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="uv-panel flex flex-col gap-2 p-4">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <Users className="size-4 text-brand" aria-hidden />
            {t("consult.dQueue")}
            {data.queue.length ? <span className="rounded-full bg-brand px-1.5 text-[11px] text-on-brand">{data.queue.length}</span> : null}
          </h2>
          {data.queue.length === 0 ? (
            <p className="rounded-xl bg-muted/60 px-3 py-6 text-center text-sm text-muted-foreground">{t("consult.dQueueEmpty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {data.queue.map((q) => (
                <li key={q.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                  <div className="flex items-start gap-2">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">
                        {q.topic} · {q.patientName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3" aria-hidden />
                        {q.expiresAt ? t("consult.dCloses", { time: istTime(q.expiresAt) }) : null}
                        {" · "}
                        {t("consult.dEarn", { amount: inr(q.doctorSharePaise) })}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy !== null || !s.online}
                      onClick={() => void accept(q.id)}
                      className="uv-btn-primary h-9 px-4 text-sm disabled:opacity-50"
                    >
                      {busy === q.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                      {t("consult.dAccept")}
                    </button>
                  </div>
                  {q.symptoms ? <p className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-sm">{q.symptoms}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-4">
                    <ChatList listId="doctor-instant-active" title={t("consult.dActive")} items={data.active} />
          <ChatList listId="doctor-instant-follow-ups" title={t("consult.dFollowUps")} items={data.followUps} />
        </div>
      </div>
    </div>
  );
}

function ChatList({ listId, title, items }: { listId: string; title: string; items: Item[] }) {
  const t = useT();
  return (
    <section className="uv-panel flex flex-col gap-1 p-4">
      <h2 className="inline-flex items-center gap-2 text-base font-semibold">
        <MessageCircle className="size-4 text-brand" aria-hidden />
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="py-3 text-sm text-muted-foreground">—</p>
      ) : (
        <DataList
          listId={listId}
          label={title}
          columns={[
            { id: "patient", header: t("table.colPatient") },
            { id: "topic", header: t("consult.topic") },
            { id: "last", header: t("tourism.req.message") },
            { id: "when", header: t("engage.vWhen") },
            { id: "unread", header: t("engage.vmNew"), align: "right" },
          ]}
          cardsClassName="flex flex-col"
          rows={items.map((c) => ({
            id: c.id,
            cells: {
              patient: {
                v: c.patientName,
                node: (
                  <Link href={`/doctor/instant/${c.id}`} className="font-medium hover:text-brand">
                    {c.patientName}
                  </Link>
                ),
              },
              topic: { v: c.topic },
              last: { v: c.lastMessage ? `${c.lastMessage.fromDoctor ? "You: " : ""}${c.lastMessage.body}` : null },
              when: { v: c.lastMessage ? istDateTime(c.lastMessage.at) : null, sort: c.lastMessage?.at },
              unread: { v: c.unread },
            },
            card: (
              <div>
                <Link
                  href={`/doctor/instant/${c.id}`}
                  className="flex items-center gap-2 rounded-xl py-2 text-sm transition-colors hover:bg-muted"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">
                      {c.patientName} <span className="font-normal text-muted-foreground">· {c.topic}</span>
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {c.lastMessage
                        ? `${c.lastMessage.fromDoctor ? "You: " : ""}${c.lastMessage.body} · ${istDateTime(c.lastMessage.at)}`
                        : "—"}
                    </span>
                  </span>
                  {c.unread ? (
                    <span className="rounded-full bg-brand px-1.5 text-[10px] font-semibold text-on-brand">{c.unread}</span>
                  ) : null}
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </div>
            ),
          }))}
        />
      )}
    </section>
  );
}
