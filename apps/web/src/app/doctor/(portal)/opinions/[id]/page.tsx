import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  FileText,
  MessageSquareText,
  User,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { getDoctorOpinion, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { OpinionStatus, rupees } from "@/components/opinions/opinion-ui";
import { OpinionReply } from "@/components/opinions/opinion-reply";
import { formatDate, formatDateKey, formatIstDateTime } from "@/lib/format-ist";

type P = Promise<{ id: string }>;

async function Content({ params }: { params: P }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/doctor/opinions/${id}`);
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const o = await getDoctorOpinion(prisma, ctx.me.user.id, id).catch(
    () => null,
  );
  if (!o) notFound();
  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/doctor/opinions"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-brand"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Second opinions
      </Link>
      <div className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-peach-soft text-hue-peach">
            <User className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">{o.patientName}</span>
            <span className="text-xs text-muted-foreground">
              Asked {formatDate(o.createdAt)} · you receive{" "}
              {rupees(o.doctorSharePaise)}
            </span>
          </div>
          <OpinionStatus status={o.status} />
        </div>
        {o.status === "OPEN" && o.dueAt ? (
          <p className="flex items-center gap-2 rounded-xl bg-hue-sky-soft px-3 py-2 text-sm text-hue-sky">
            <Clock className="size-4 shrink-0" aria-hidden />
            Reply by {formatIstDateTime(o.dueAt)}. After that the patient is
            refunded.
          </p>
        ) : null}
        <div className="flex flex-col gap-1">
          <h2 className="text-xs font-medium text-muted-foreground">
            Question
          </h2>
          <p className="whitespace-pre-wrap text-sm">{o.question}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <h2 className="text-xs font-medium text-muted-foreground">Reports</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {o.records.map((r) => (
              <li key={r.id}>
                <a
                  href={`/api/v1/me/health-records/${r.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:border-brand/40"
                >
                  <FileText
                    className="size-4 shrink-0 text-hue-teal"
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {r.title}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDateKey(r.recordDate)}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {o.status === "OPEN" ? <OpinionReply id={o.id} /> : null}
      {o.status === "ANSWERED" && o.answer ? (
        <div className="uv-panel flex flex-col gap-2 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquareText className="size-4 text-hue-mint" aria-hidden />
            Your answer · {o.answeredAt ? formatIstDateTime(o.answeredAt) : ""}
          </h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {o.answer}
          </p>
          {o.suggestVisit ? (
            <p className="text-xs text-muted-foreground">
              You suggested a visit.
            </p>
          ) : null}
        </div>
      ) : null}
      {o.status === "DECLINED" ? (
        <p className="uv-panel p-4 text-sm">
          You declined: “{o.declineReason}”. The patient was refunded.
        </p>
      ) : null}
      {o.status === "EXPIRED" ? (
        <p className="uv-panel p-4 text-sm">
          No answer was sent in time; the patient was refunded.
        </p>
      ) : null}
    </div>
  );
}

export default function DoctorOpinionPage({ params }: { params: P }) {
  return (
    <Suspense
      fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
    >
      <Content params={params} />
    </Suspense>
  );
}
