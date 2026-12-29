"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock3,
  FileImage,
  FileText,
  Inbox,
  MessageCircleQuestion,
  Pill,
  RotateCcw,
} from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const WAITING_COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "report", header: "Report" },
  { id: "kind", header: "Kind" },
  { id: "dated", header: "Dated" },
  { id: "asked", header: "Sent" },
  { id: "question", header: "Question" },
];

const ANSWERED_COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "report", header: "Report" },
  { id: "verdict", header: "Verdict" },
  { id: "reply", header: "Reply" },
  { id: "answered", header: "Answered" },
];

/** Plan E1: the doctor's inbox of reports patients sent for a look. */

type Verdict = "normal" | "discuss" | "change_medicine" | "repeat_test";

type Item = {
  id: string;
  patient: string;
  recordTitle: string;
  recordKind: string;
  recordDate: string;
  recordUrl: string;
  contentType: string;
  question: string | null;
  askedAt: string;
  status: "requested" | "answered";
  verdict: Verdict | null;
  verdictLabel: string | null;
  reply: string | null;
  answeredAt: string | null;
};

type Data = {
  waiting: Item[];
  answered: Item[];
  verdicts: { key: string; label: string }[];
};

const STYLE: Record<
  Verdict,
  { on: string; off: string; Icon: typeof CheckCircle2 }
> = {
  normal: {
    on: "border-emerald-600 bg-emerald-600 text-white",
    off: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  discuss: {
    on: "border-sky-600 bg-sky-600 text-white",
    off: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300",
    Icon: MessageCircleQuestion,
  },
  change_medicine: {
    on: "border-amber-600 bg-amber-600 text-white",
    off: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
    Icon: Pill,
  },
  repeat_test: {
    on: "border-violet-600 bg-violet-600 text-white",
    off: "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300",
    Icon: RotateCcw,
  },
};

const KIND: Record<string, string> = {
  lab_report: "Lab report",
  scan: "Scan",
  prescription: "Prescription",
  discharge: "Discharge summary",
  other: "File",
};

export function ReportReviewInbox({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold">
          <Clock3 className="size-4 text-hue-amber" aria-hidden />
          Waiting for you
          <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-xs font-medium text-hue-amber">
            {data.waiting.length}
          </span>
        </h2>
        {data.waiting.length === 0 ? (
          <div className="uv-panel flex items-center gap-3 p-4 text-sm text-muted-foreground">
            <Inbox className="size-5 text-hue-teal" aria-hidden />
            Nothing waiting. Patients you have seen can send a report from their
            health record.
          </div>
        ) : (
          <DataList
            listId="doctor-reports-waiting"
            label="Reports waiting for you"
            columns={WAITING_COLUMNS}
            cardsClassName="grid gap-3 lg:grid-cols-2"
            rows={data.waiting.map((r) => ({
              id: r.id,
              cells: {
                patient: { v: r.patient },
                report: {
                  v: r.recordTitle,
                  node: (
                    <a href={r.recordUrl} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                      {r.recordTitle}
                    </a>
                  ),
                },
                kind: { v: KIND[r.recordKind] ?? "File" },
                dated: { v: formatDate(r.recordDate), sort: r.recordDate },
                asked: { v: formatDateTime(r.askedAt), sort: r.askedAt },
                question: { v: r.question },
              },
              card: <WaitingCard item={r} verdicts={data.verdicts} onDone={setData} />,
            }))}
          />
        )}
      </section>

      {data.answered.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <CheckCircle2 className="size-4 text-hue-mint" aria-hidden />
            Answered recently
          </h2>
          <DataList
            listId="doctor-reports-answered"
            label="Answered recently"
            columns={ANSWERED_COLUMNS}
            cardsClassName="flex flex-col divide-y divide-border"
            rows={data.answered.map((r) => {
              const v = r.verdict ? STYLE[r.verdict] : null;
              return {
                id: r.id,
                cells: {
                  patient: { v: r.patient },
                  report: {
                    v: r.recordTitle,
                    node: (
                      <a href={r.recordUrl} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                        {r.recordTitle}
                      </a>
                    ),
                  },
                  verdict: { v: r.verdictLabel },
                  reply: { v: r.reply },
                  answered: { v: r.answeredAt ? formatDate(r.answeredAt) : null, sort: r.answeredAt },
                },
                card: (
                  <div className="flex items-start gap-3 p-3">
                    <FileLink item={r} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-sm font-medium">
                        {r.patient} · <span className="font-normal">{r.recordTitle}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">Answered {r.answeredAt ? formatDate(r.answeredAt) : ""}</span>
                      {r.reply ? <p className="text-sm text-muted-foreground">{r.reply}</p> : null}
                    </div>
                    {v && r.verdictLabel ? (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${v.off}`}
                      >
                        <v.Icon className="size-3.5" aria-hidden />
                        {r.verdictLabel}
                      </span>
                    ) : null}
                  </div>
                ),
              };
            })}
            className="uv-panel p-3"
          />
        </section>
      ) : null}
    </div>
  );
}

function FileLink({ item }: { item: Item }) {
  const Icon = item.contentType === "application/pdf" ? FileText : FileImage;
  return (
    <a
      href={item.recordUrl}
      target="_blank"
      rel="noreferrer"
      className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky hover:opacity-80"
      aria-label={`Open ${item.recordTitle}`}
    >
      <Icon className="size-5" aria-hidden />
    </a>
  );
}

function WaitingCard({
  item,
  verdicts,
  onDone,
}: {
  item: Item;
  verdicts: Data["verdicts"];
  onDone: (d: Data) => void;
}) {
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsLine = verdict === "change_medicine" || verdict === "repeat_test";

  async function send() {
    if (!verdict) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/doctors/me/report-reviews/${item.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ verdict, reply }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(body?.message ?? "Could not send. Please try again.");
      return;
    }
    onDone(body as Data);
  }

  return (
        <div className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <FileLink item={item} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-semibold">{item.patient}</span>
          <a
            href={item.recordUrl}
            target="_blank"
            rel="noreferrer"
            className="truncate text-sm text-brand hover:underline"
          >
            {item.recordTitle}
          </a>
          <span className="text-xs text-muted-foreground">
            {[
              KIND[item.recordKind] ?? "File",
              `dated ${formatDate(item.recordDate)}`,
              `sent ${formatDateTime(item.askedAt)}`,
            ].join(" · ")}
          </span>
        </div>
      </div>
      {item.question ? (
        <p className="rounded-xl bg-muted/60 px-3 py-2 text-sm">
          <span className="text-xs font-medium text-muted-foreground">
            Patient asks:{" "}
          </span>
          {item.question}
        </p>
      ) : null}
      <div
        className="flex flex-wrap gap-2"
        role="radiogroup"
        aria-label="Your verdict"
      >
        {verdicts.map((v) => {
          const key = v.key as Verdict;
          const s = STYLE[key];
          const on = verdict === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setVerdict(key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${on ? s.on : s.off}`}
            >
              <s.Icon className="size-3.5" aria-hidden />
              {v.label}
            </button>
          );
        })}
      </div>
      <textarea
        className="uv-input min-h-16 py-2 text-sm"
        maxLength={600}
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder={
          needsLine
            ? "What should the patient do? e.g. Take Metformin 500 twice a day from tomorrow."
            : "Add a line for the patient (optional)"
        }
        aria-label="Note for the patient"
      />
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="uv-btn-primary h-9 w-fit px-4 text-sm"
        disabled={busy || !verdict || (needsLine && !reply.trim())}
        onClick={() => void send()}
      >
        {busy ? "Sending…" : "Send answer"}
      </button>
        </div>
  );
}
