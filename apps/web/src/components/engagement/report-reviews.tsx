"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock3,
  FileText,
  MessageCircleQuestion,
  Pill,
  RotateCcw,
  Stethoscope,
  X,
} from "lucide-react";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDate } from "@/lib/format-ist";

/** Plan E1: "Ask my doctor about this report", the patient side. */

type Doctor = {
  doctorProfileId: string;
  name: string;
  slug: string;
  speciality: string | null;
  lastVisitAt: string;
  accepts: boolean;
};

type Review = {
  id: string;
  recordId: string;
  recordTitle: string;
  recordUrl: string;
  recordDate: string;
  doctorName: string;
  doctorSlug: string;
  question: string | null;
  status: "requested" | "answered" | "withdrawn";
  verdict: "normal" | "discuss" | "change_medicine" | "repeat_test" | null;
  verdictLabel: string | null;
  reply: string | null;
  askedAt: string;
  answeredAt: string | null;
  isNew: boolean;
};

type Data = {
  reviews: Review[];
  doctors: Doctor[];
  openCount: number;
  openLimit: number;
};

const CHANGED = "docbook:report-reviews";

/** Colour and icon for each verdict, so the answer reads at a glance. */
export const VERDICT_STYLE: Record<
  NonNullable<Review["verdict"]>,
  { cls: string; Icon: typeof CheckCircle2 }
> = {
  normal: {
    cls: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  discuss: {
    cls: "bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
    Icon: MessageCircleQuestion,
  },
  change_medicine: {
    cls: "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
    Icon: Pill,
  },
  repeat_test: {
    cls: "bg-violet-50 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300",
    Icon: RotateCcw,
  },
};

async function load(): Promise<Data | null> {
  const r = await fetch("/api/v1/me/report-reviews", {
    cache: "no-store",
  }).catch(() => null);
  return r?.ok ? ((await r.json()) as Data) : null;
}

/** Small link on a record row that opens the "ask a doctor" dialog. */
export function AskDoctorButton({
  recordId,
  recordTitle,
}: {
  recordId: string;
  recordTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [doctor, setDoctor] = useState("");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function start() {
    setOpen(true);
    setError(null);
    setSent(false);
    const d = await load();
    setData(d);
    const first = d?.doctors.find((x) => x.accepts);
    setDoctor((cur) => cur || first?.doctorProfileId || "");
  }

  async function send() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/me/report-reviews", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ recordId, doctorProfileId: doctor, question }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(body?.message ?? "Could not send. Please try again.");
      return;
    }
    setData(body);
    setSent(true);
    setQuestion("");
    window.dispatchEvent(new Event(CHANGED));
  }

  const already = data?.reviews.filter(
    (r) => r.recordId === recordId && r.status !== "withdrawn",
  );
  const accepting = data?.doctors.filter((d) => d.accepts) ?? [];
  const full = data ? data.openCount >= data.openLimit : false;

  return (
    <>
      <button
        type="button"
        className="inline-flex items-center gap-1 font-medium text-hue-sky hover:underline"
        onClick={() => void start()}
      >
        <Stethoscope className="size-3.5" aria-hidden />
        Ask a doctor
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`ask-${recordId}`}
            className="flex max-h-[90vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-2xl bg-background p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
                <Stethoscope className="size-4" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 id={`ask-${recordId}`} className="text-base font-semibold">
                  Ask a doctor about this report
                </h2>
                <p className="truncate text-xs text-muted-foreground">
                  {recordTitle}
                </p>
              </div>
              <button
                type="button"
                className="grid size-8 place-items-center rounded-full hover:bg-muted"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {!data ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : sent ? (
              <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  Sent. You&apos;ll get a notice when the doctor answers.
                  Answers show under &ldquo;Doctor&apos;s view on your
                  reports&rdquo; on this page.
                </span>
              </div>
            ) : accepting.length === 0 ? (
              <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
                You can ask a doctor you&apos;ve seen in the last year, if they
                take questions between visits. None of your doctors do yet.
              </p>
            ) : (
              <>
                {already?.length ? (
                  <ul className="flex flex-col gap-1 text-xs">
                    {already.map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center gap-1.5 text-muted-foreground"
                      >
                        <Clock3 className="size-3.5" aria-hidden />
                        {r.status === "answered"
                          ? `${r.doctorName} answered: ${r.verdictLabel}`
                          : `Sent to ${r.doctorName} on ${formatDate(r.askedAt)}`}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">Doctor</span>
                  <select
                    className="uv-input h-10"
                    value={doctor}
                    onChange={(e) => setDoctor(e.target.value)}
                  >
                    {accepting.map((d) => (
                      <option key={d.doctorProfileId} value={d.doctorProfileId}>
                        {[d.name, d.speciality].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">
                    What would you like to know?{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </span>
                  <textarea
                    className="uv-input min-h-20 py-2"
                    maxLength={300}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="e.g. Is my sugar level okay? Do I need to change my tablets?"
                  />
                </label>
                <p className="text-xs text-muted-foreground">
                  The doctor can open this file even if it isn&apos;t shared
                  with all doctors. For anything urgent, call the clinic or 112.
                </p>
                {full ? (
                  <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                    You have {data.openLimit} reports waiting for an answer.
                    Please wait for one before sending another.
                  </p>
                ) : null}
                {error ? (
                  <p className="text-sm text-destructive" role="alert">
                    {error}
                  </p>
                ) : null}
                <button
                  type="button"
                  className="uv-btn-primary h-10"
                  disabled={busy || !doctor || full}
                  onClick={() => void send()}
                >
                  {busy ? "Sending…" : "Send to doctor"}
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Patient: answers from doctors, on the health record page. */
export function DoctorReviewsPanel() {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    let live = true;
    const refresh = () =>
      void load().then((d) => {
        if (live) setData(d);
      });
    refresh();
    window.addEventListener(CHANGED, refresh);
    return () => {
      live = false;
      window.removeEventListener(CHANGED, refresh);
    };
  }, []);

  // Seeing the answers marks them read (after they have been shown once as new).
  useEffect(() => {
    if (data?.reviews.some((r) => r.isNew))
      void fetch("/api/v1/me/report-reviews/seen", { method: "POST" }).catch(
        () => null,
      );
  }, [data]);

  async function withdraw(id: string) {
    const r = await fetch(`/api/v1/me/report-reviews/${id}`, {
      method: "DELETE",
    }).catch(() => null);
    if (r?.ok) setData(await r.json());
  }

  if (!data || data.reviews.length === 0) return null;
  return (
    <section
      id="doctor-reviews"
      className="uv-panel flex scroll-mt-24 flex-col gap-3 p-4"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
          <Stethoscope className="size-4" aria-hidden />
        </span>
        <div className="flex flex-col">
          <h2 className="text-base font-semibold">
            Doctor&apos;s view on your reports
          </h2>
          <p className="text-xs text-muted-foreground">
            Reports you sent with &ldquo;Ask a doctor&rdquo;, and what they
            said.
          </p>
        </div>
      </div>
      <DataList
        listId="patient-report-reviews"
        label="Doctor's view on your reports"
        cardsClassName="flex flex-col gap-2"
        columns={[
          { id: "report", header: "Report" },
          { id: "doctor", header: "Doctor" },
          { id: "sent", header: "Sent" },
          { id: "answered", header: "Answered" },
          { id: "question", header: "You asked" },
          { id: "answer", header: "Answer" },
          { id: "reply", header: "Reply" },
          { id: "actions", header: "Actions", actions: true },
        ]}
        rows={data.reviews.map((r) => {
          const v = r.verdict ? VERDICT_STYLE[r.verdict] : null;
          const book =
            r.verdict === "discuss" ||
            r.verdict === "repeat_test" ||
            r.verdict === "change_medicine" ? (
              <Link
                href={`/doctor/${r.doctorSlug}`}
                className="w-fit text-xs font-medium text-brand hover:underline"
              >
                Book a visit with {r.doctorName}
              </Link>
            ) : null;
          const takeBack =
            r.status === "requested" ? (
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-destructive"
                onClick={() => void withdraw(r.id)}
              >
                Take back
              </button>
            ) : null;
          return {
            id: r.id,
            cells: {
              report: {
                v: r.recordTitle,
                node: (
                  <a href={r.recordUrl} target="_blank" rel="noreferrer" className="font-medium hover:text-brand">
                    {r.recordTitle}
                  </a>
                ),
              },
              doctor: { v: r.doctorName },
              sent: { v: formatDate(r.askedAt), sort: r.askedAt },
              answered: { v: r.answeredAt ? formatDate(r.answeredAt) : null, sort: r.answeredAt },
              question: { v: r.question },
              answer: { v: r.verdictLabel ?? "Waiting for the doctor" },
              reply: { v: r.reply },
              actions: { v: null, node: takeBack ?? book },
            },
            card: (
            <div
              className="flex items-start gap-3 rounded-xl border border-border p-3"
            >
              <a
                href={r.recordUrl}
                target="_blank"
                rel="noreferrer"
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"
                aria-label={`Open ${r.recordTitle}`}
              >
                <FileText className="size-4" aria-hidden />
              </a>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate text-sm font-medium">
                    {r.recordTitle}
                  </span>
                  {r.isNew ? (
                    <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-on-brand">
                      New
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  {r.doctorSlug ? (
                    <Link
                      href={`/doctor/${r.doctorSlug}`}
                      className="hover:text-brand"
                    >
                      {r.doctorName}
                    </Link>
                  ) : (
                    r.doctorName
                  )}
                  {" · "}
                  {r.status === "answered" && r.answeredAt
                    ? `answered ${formatDate(r.answeredAt)}`
                    : `sent ${formatDate(r.askedAt)}`}
                </p>
                {r.question ? (
                  <p className="text-xs text-muted-foreground">
                    You asked: {r.question}
                  </p>
                ) : null}
                {v && r.verdictLabel ? (
                  <span
                    className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${v.cls}`}
                  >
                    <v.Icon className="size-3.5" aria-hidden />
                    {r.verdictLabel}
                  </span>
                ) : (
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                    <Clock3 className="size-3.5" aria-hidden />
                    Waiting for the doctor
                  </span>
                )}
                {r.reply ? <p className="text-sm">{r.reply}</p> : null}
                {book}
              </div>
              {takeBack}
            </div>
            ),
          };
        })}
      />
    </section>
  );
}
