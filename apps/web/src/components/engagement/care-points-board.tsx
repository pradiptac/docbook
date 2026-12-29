"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Gift,
  MessageSquareHeart,
  NotebookPen,
  Star,
  Syringe,
  Ticket,
} from "lucide-react";
import type { CarePointsView } from "@docbook/business-logic";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDate } from "@/lib/format-ist";

const EARN = [
  {
    key: "visit",
    label: "Complete a visit",
    icon: CalendarCheck,
    tone: "bg-hue-sky-soft text-hue-sky",
  },
  {
    key: "confirmed",
    label: "Confirm your visit from the reminder",
    icon: CheckCircle2,
    tone: "bg-hue-mint-soft text-hue-mint",
  },
  {
    key: "reading",
    label: "Log a reading (BP, sugar, weight…)",
    icon: Activity,
    tone: "bg-hue-rose-soft text-hue-rose",
  },
  {
    key: "diary",
    label: "Fill in your health diary",
    icon: NotebookPen,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  {
    key: "review",
    label: "Review your doctor",
    icon: Star,
    tone: "bg-hue-amber-soft text-hue-amber",
  },
  {
    key: "feedback",
    label: "Share visit feedback",
    icon: MessageSquareHeart,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  {
    key: "vaccine",
    label: "Record a vaccine",
    icon: Syringe,
    tone: "bg-hue-teal-soft text-hue-teal",
  },
  {
    key: "programme",
    label: "Finish a health programme (4+ weeks)",
    icon: ClipboardCheck,
    tone: "bg-hue-peach-soft text-hue-peach",
  },
] as const;

export function CarePointsBoard({ view }: { view: CarePointsView }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const pct = Math.min(
    100,
    Math.round((view.balance / view.redeemPoints) * 100),
  );
  const rupees = view.redeemValuePaise / 100;

  async function redeem() {
    setBusy(true);
    setNote(null);
    const r = await fetch("/api/v1/me/points/redeem", { method: "POST" }).catch(
      () => null,
    );
    const j = await r?.json().catch(() => ({}));
    setBusy(false);
    if (!r?.ok)
      return setNote({ ok: false, text: j?.message ?? "Could not redeem." });
    setNote({
      ok: true,
      text: `Your code ${j.code} gives ₹${j.valuePaise / 100} off. Use it at checkout.`,
    });
    router.refresh();
  }

  const state = (c: CarePointsView["rewards"][number]) =>
    c.used ? "Used" : c.expired ? "Expired" : c.endsAt ? `Use by ${formatDate(c.endsAt)}` : "";
  const copy = (c: CarePointsView["rewards"][number]) =>
    !c.used && !c.expired ? (
      <button
        type="button"
        className="uv-btn-ghost h-8 px-2 text-xs"
        onClick={() =>
          void navigator.clipboard
            .writeText(c.code)
            .then(() => setNote({ ok: true, text: `Copied ${c.code}.` }))
        }
      >
        <Copy className="size-3.5" aria-hidden />
        Copy
      </button>
    ) : null;

  return (
    <div className="flex flex-col gap-4">
      <section className="uv-panel flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-hue-amber-soft text-hue-amber">
            <Gift className="size-6" aria-hidden />
          </span>
          <div className="flex min-w-48 flex-1 flex-col">
            <span className="text-sm text-muted-foreground">Your balance</span>
            <span className="font-heading text-3xl font-semibold tabular-nums">
              {view.balance} points
            </span>
            <span className="text-xs text-muted-foreground">
              {view.earnedThisYear} earned this year
            </span>
          </div>
          <button
            type="button"
            className="uv-btn-primary h-10"
            disabled={busy || view.balance < view.redeemPoints}
            onClick={() => void redeem()}
          >
            <Ticket className="size-4" aria-hidden />
            Get ₹{rupees} off
          </button>
        </div>
        <div className="flex flex-col gap-1">
          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Points towards a reward"
            aria-valuenow={Math.min(view.balance, view.redeemPoints)}
            aria-valuemin={0}
            aria-valuemax={view.redeemPoints}
          >
            <div
              className="h-full rounded-full bg-hue-amber"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground">
            {view.balance >= view.redeemPoints
              ? `Ready: ${view.redeemPoints} points become a ₹${rupees} code for your next visit or lab test.`
              : `${view.redeemPoints - view.balance} more points for a ₹${rupees} code.`}
          </span>
        </div>
        {note ? (
          <p
            role={note.ok ? "status" : "alert"}
            className={`text-sm ${note.ok ? "text-hue-mint" : "text-destructive"}`}
          >
            {note.text}
          </p>
        ) : null}
      </section>

      {view.rewards.length ? (
        <section className="uv-panel flex flex-col gap-2 p-4">
          <h2 className="text-sm font-semibold">Your reward codes</h2>
          <DataList
            listId="patient-reward-codes"
            label="Your reward codes"
            cardsClassName="flex flex-col gap-1.5"
            columns={[
              { id: "code", header: "Code" },
              { id: "value", header: "Value (₹)", align: "right" },
              { id: "status", header: "Status" },
              { id: "ends", header: "Use by" },
              { id: "actions", header: "Actions", actions: true },
            ]}
            rows={view.rewards.map((c) => ({
              id: c.code,
              cells: {
                code: { v: c.code, node: <span className="font-mono font-semibold tracking-wide">{c.code}</span> },
                value: { v: c.valuePaise / 100, node: `₹${c.valuePaise / 100}` },
                status: { v: c.used ? "Used" : c.expired ? "Expired" : "Ready" },
                ends: { v: c.endsAt ? formatDate(c.endsAt) : null, sort: c.endsAt ? new Date(c.endsAt).getTime() : null },
                actions: { v: null, node: copy(c) },
              },
              card: (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border px-3 py-2 text-sm">
                  <Ticket className="size-4 text-hue-amber" aria-hidden />
                  <span className="font-mono font-semibold tracking-wide">
                    {c.code}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    ₹{c.valuePaise / 100} off
                  </span>
                  <span className="flex-1 text-xs text-muted-foreground">
                    {state(c)}
                  </span>
                  {copy(c)}
                </div>
              ),
            }))}
          />
        </section>
      ) : null}

      <section className="uv-panel flex flex-col gap-2 p-4">
        <h2 className="text-sm font-semibold">How to earn</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {EARN.map((e) => (
            <li
              key={e.key}
              className="flex items-center gap-3 rounded-xl border border-border px-3 py-2 text-sm"
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg ${e.tone}`}
              >
                <e.icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">{e.label}</span>
              <span className="font-semibold tabular-nums text-hue-amber">
                +{view.table[e.key]}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          Readings and diary days each earn on up to{" "}
          {view.readingDaysPerMonth} days a month. Each visit, review or vaccine
          counts once.
        </p>
      </section>

      {view.history.length ? (
        <section className="uv-panel flex flex-col gap-2 p-4">
          <h2 className="text-sm font-semibold">History</h2>
          <DataList
            listId="patient-points-history"
            label="Points history"
            cardsClassName="divide-y divide-border"
            columns={[
              { id: "date", header: "Date" },
              { id: "for", header: "For" },
              { id: "points", header: "Points", align: "right" },
            ]}
            rows={view.history.map((h) => ({
              id: h.id,
              cells: {
                date: { v: formatDate(h.at), sort: new Date(h.at).getTime() },
                for: { v: h.label },
                points: { v: h.points, node: h.points > 0 ? `+${h.points}` : h.points },
              },
              card: (
              <div
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="flex flex-col">
                  <span>{h.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(h.at)}
                  </span>
                </span>
                <span
                  className={`font-semibold tabular-nums ${h.points < 0 ? "text-muted-foreground" : "text-hue-mint"}`}
                >
                  {h.points > 0 ? `+${h.points}` : h.points}
                </span>
              </div>
              ),
            }))}
          />
        </section>
      ) : null}
    </div>
  );
}
