"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowUpRight, CheckCircle2, Inbox, Loader2, MessageSquareText, PenLine, ShieldCheck, UserRound } from "lucide-react";
import { ANSWER_MAX } from "@docbook/validation";
import { useT } from "@/components/i18n/locale-provider";
import { shortDate } from "@/components/community/format";
import { cn } from "@/lib/utils";
import { DataList } from "@/components/ui/data-list/data-list";

type Item = {
  id: string;
  slug: string;
  title: string;
  details: string;
  ageYears: number | null;
  gender: string;
  forSelf: boolean;
  askerFirstName: string | null;
  status: string;
  emergencyFlag: boolean;
  speciality: string;
  concern: string | null;
  answers: number;
  createdAt: string;
  myAnswer: { id: string; body: string; status: string; updatedAt: string } | null;
};

export type DoctorQuestionsData = {
  tab: "open" | "answered";
  verified: boolean;
  specialities: string[];
  profileSlug: string;
  counts: { open: number; answered: number };
  items: Item[];
};

/** Doctor's "Open questions": tabs, question cards and an inline answer box. */
export function DoctorQuestions({ initial }: { initial: DoctorQuestionsData }) {
  const t = useT();
  const router = useRouter();
  const [items, setItems] = useState(initial.items);
  const [open, setOpen] = useState<string | null>(null);
  const tabs = [
    { id: "open", label: t("qa.dOpen"), n: initial.counts.open },
    { id: "answered", label: t("qa.dAnswered"), n: initial.counts.answered },
  ] as const;

    // A notification links to one question (#q-…), which may be on a later page: put it first.
  useEffect(() => {
    const id = window.location.hash.replace(/^#q-/, "");
    if (!id) return;
    // The hash is only known in the browser, after the first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems((cur) => [...cur.filter((q) => q.id === id), ...cur.filter((q) => q.id !== id)]);
    requestAnimationFrame(() => document.getElementById(`q-${id}`)?.scrollIntoView());
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("qa.dTitle")} className="inline-flex rounded-xl border border-border bg-muted p-1">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.id === "open" ? "/doctor/questions" : "/doctor/questions?tab=answered"}
              aria-current={initial.tab === tab.id ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors",
                initial.tab === tab.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              <span className={cn("rounded-full px-1.5 text-[11px] font-semibold", initial.tab === tab.id ? "bg-brand text-on-brand" : "bg-background text-muted-foreground")}>
                {tab.n}
              </span>
            </Link>
          ))}
        </nav>
        {initial.specialities.length ? (
          <p className="text-[13px] text-muted-foreground">{t("qa.dSpecs", { list: initial.specialities.join(", ") })}</p>
        ) : null}
      </div>

      {!initial.verified ? (
        <p className="flex items-start gap-2 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          {t("qa.dNotVerified")}
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-5">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-sky-soft text-hue-sky">
            <Inbox className="size-5" aria-hidden />
          </span>
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">{initial.tab === "open" ? t("qa.dEmpty") : t("qa.dNoneAnswered")}</p>
        </div>
      ) : (
        <DataList
          listId="doctor-questions"
          label={t("qa.dTitle")}
          columns={[
            { id: "title", header: t("qa.fTitle") },
            { id: "details", header: t("qa.fDetails") },
            { id: "speciality", header: t("qa.fSpeciality") },
            { id: "concern", header: t("consult.topic") },
            { id: "asked", header: t("engage.vWhen") },
            { id: "about", header: t("qa.fWho") },
            { id: "answers", header: t("table.colAnswers"), align: "right" },
            { id: "mine", header: t("qa.dYourAnswer") },
          ]}
          cardsClassName="flex flex-col gap-3"
          rows={items.map((q) => ({
            id: q.id,
            cells: {
              title: { v: q.title, node: <span className="font-medium">{q.title}</span> },
              details: { v: q.details, node: <span className="line-clamp-2 min-w-48">{q.details}</span> },
              speciality: { v: q.speciality },
              concern: { v: q.concern },
              asked: { v: shortDate(q.createdAt), sort: q.createdAt },
              about: { v: aboutText(q, t) },
              answers: { v: q.answers },
              mine: {
                v: q.myAnswer?.body,
                node: q.myAnswer ? <span className="line-clamp-2 min-w-48">{q.myAnswer.body}</span> : undefined,
              },
            },
            card: (
              <div id={`q-${q.id}`} className="scroll-mt-24">
                <QuestionCard
                  q={q}
                  expanded={open === q.id}
                  onToggle={() => setOpen((cur) => (cur === q.id ? null : q.id))}
                  onAnswered={(body) => {
                    setItems((cur) =>
                      cur.map((x) =>
                        x.id === q.id
                          ? {
                              ...x,
                              myAnswer: { id: x.myAnswer?.id ?? "new", body, status: "PUBLISHED", updatedAt: new Date().toISOString() },
                            }
                          : x,
                      ),
                    );
                    setOpen(null);
                    router.refresh();
                  }}
                />
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}

function aboutText(q: Item, t: ReturnType<typeof useT>) {
  const gender = { female: t("qa.gFemale"), male: t("qa.gMale"), other: t("qa.gOther") }[q.gender as "female" | "male" | "other"];
  return [
    q.askerFirstName ?? t("qa.anonymous"),
    q.ageYears != null ? t("qa.age", { n: q.ageYears }) : null,
    gender ?? null,
    q.forSelf ? null : t("qa.forSomeone"),
  ]
    .filter(Boolean)
    .join(" · ");
}

function QuestionCard({
  q,
  expanded,
  onToggle,
  onAnswered,
}: {
  q: Item;
  expanded: boolean;
  onToggle: () => void;
  onAnswered: (body: string) => void;
}) {
  const t = useT();
  const [body, setBody] = useState(q.myAnswer?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
    const about = aboutText(q, t);
  const hidden = q.myAnswer?.status === "HIDDEN";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/doctors/me/questions/${encodeURIComponent(q.id)}/answer`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body }),
    }).catch(() => null);
    const json = (res ? await res.json().catch(() => null) : null) as { message?: string } | null;
    setBusy(false);
    if (!res?.ok) {
      setError(json?.message ?? t("qa.sendFailed"));
      return;
    }
    onAnswered(body.trim());
  }

  return (
    <article className={cn("rounded-2xl border bg-card p-4 transition-shadow sm:p-5", expanded ? "border-brand/40 shadow-[0_18px_40px_-28px_rgb(15_42_40/0.55)]" : "border-border")}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand-ink">{q.speciality}</span>
        {q.concern ? <span className="rounded-full bg-muted px-2.5 py-0.5 font-medium">{q.concern}</span> : null}
        <span className="text-muted-foreground">{shortDate(q.createdAt)}</span>
        {q.answers ? <span className="text-muted-foreground">· {t("qa.answersCount", { n: q.answers })}</span> : null}
      </div>
      <h3 className="mt-2 text-base font-semibold leading-snug">{q.title}</h3>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <UserRound className="size-3.5" aria-hidden />
        {about}
      </p>
      <p className={cn("mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground/90", expanded ? "" : "line-clamp-3")}>{q.details}</p>
      {q.emergencyFlag ? (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-warning-soft px-2.5 py-1 text-xs font-medium text-warning">
          <AlertTriangle className="size-3.5" aria-hidden />
          {t("qa.dEmergencyFlag")}
        </p>
      ) : null}

      {q.myAnswer && !expanded ? (
        <div className="mt-3 rounded-xl border border-success/25 bg-success-soft/50 p-3 text-sm">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
            <CheckCircle2 className="size-3.5" aria-hidden />
            {hidden ? t("qa.dHidden") : t("qa.dYourAnswer")}
          </p>
          <p className="mt-1 line-clamp-3 whitespace-pre-line text-foreground/90">{q.myAnswer.body}</p>
        </div>
      ) : null}

      {expanded ? (
        <form onSubmit={(e) => void save(e)} className="mt-3 flex flex-col gap-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            <span className="flex items-baseline justify-between">
              {t("qa.dYourAnswer")}
              <span className="text-xs font-normal tabular-nums text-muted-foreground">{t("qa.chars", { n: body.length, max: ANSWER_MAX })}</span>
            </span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={7}
              minLength={40}
              maxLength={ANSWER_MAX}
              required
              autoFocus
              placeholder={t("qa.dAnswerPh")}
              className="uv-input h-auto min-h-40 rounded-xl py-2.5 font-normal leading-relaxed"
            />
          </label>
          <p className="text-xs text-muted-foreground">{t("qa.dAnswerHint")}</p>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="uv-btn-primary h-10 gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-60">
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MessageSquareText className="size-4" aria-hidden />}
              {q.myAnswer ? t("qa.dUpdate") : t("qa.dPost")}
            </button>
            <button type="button" onClick={onToggle} className="uv-btn-secondary h-10 rounded-xl px-4 text-sm">
              {t("qa.dCancel")}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {!hidden ? (
            <button type="button" onClick={onToggle} className="uv-btn-primary h-9 gap-2 rounded-xl px-4 text-sm font-semibold">
              <PenLine className="size-4" aria-hidden />
              {q.myAnswer ? t("qa.dEdit") : t("qa.dAnswer")}
            </button>
          ) : null}
          {q.status === "ANSWERED" ? (
            <Link href={`/questions/${q.slug}`} className="uv-btn-secondary h-9 gap-1.5 rounded-xl px-3.5 text-sm" target="_blank">
              {t("qa.dViewPublic")}
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          ) : null}
        </div>
      )}
    </article>
  );
}
