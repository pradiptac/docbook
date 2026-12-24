import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  CalendarPlus,
  Clock,
  FileText,
  MessageSquareText,
  Stethoscope,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { getMyOpinion } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { OpinionStatus, rupees } from "@/components/opinions/opinion-ui";
import { OpinionCancel } from "@/components/opinions/opinion-cancel";
import { formatDate, formatIstDateTime } from "@/lib/format-ist";

type P = Promise<{ id: string }>;

async function Content({ params }: { params: P }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/opinions/${id}`);
  const o = await getMyOpinion(prisma, ctx.me.user.id, id).catch(() => null);
  if (!o) notFound();
  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/patient/opinions"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-brand"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Second opinion
      </Link>
      <div className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
            <Stethoscope className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <Link
              href={`/doctor/${o.doctor.slug}`}
              className="font-semibold hover:text-brand"
            >
              {o.doctor.name}
            </Link>
            <span className="text-xs text-muted-foreground">
              For {o.patientName} · asked {formatDate(o.createdAt)} ·{" "}
              {rupees(o.feePaise)}
            </span>
          </div>
          <OpinionStatus status={o.status} />
        </div>
        {o.status === "OPEN" && o.dueAt ? (
          <p className="flex items-center gap-2 rounded-xl bg-hue-sky-soft px-3 py-2 text-sm text-hue-sky">
            <Clock className="size-4 shrink-0" aria-hidden />
            Reply due by {formatIstDateTime(o.dueAt)}. If there&apos;s no reply
            by then, you get a full refund.
          </p>
        ) : null}
        <div className="flex flex-col gap-1">
          <h2 className="text-xs font-medium text-muted-foreground">
            Your question
          </h2>
          <p className="whitespace-pre-wrap text-sm">{o.question}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <h2 className="text-xs font-medium text-muted-foreground">
            Reports shared
          </h2>
          <ul className="flex flex-wrap gap-2">
            {o.records.map((r) => (
              <li key={r.id}>
                <a
                  href={`/api/v1/me/health-records/${r.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-hue-teal-soft px-2.5 py-1 text-xs font-medium text-hue-teal hover:underline"
                >
                  <FileText className="size-3.5" aria-hidden />
                  {r.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
        {o.status === "PENDING_PAYMENT" && o.paymentId ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/pay/${o.paymentId}`}
              className="uv-btn-primary h-10 px-5"
            >
              Pay {rupees(o.feePaise)}
            </Link>
            <OpinionCancel id={o.id} paid={false} />
          </div>
        ) : null}
        {o.status === "OPEN" ? <OpinionCancel id={o.id} paid /> : null}
      </div>
      {o.status === "ANSWERED" && o.answer ? (
        <div className="uv-panel flex flex-col gap-3 border-hue-mint/40 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
              <MessageSquareText className="size-5" aria-hidden />
            </span>
            <div className="flex flex-col">
              <h2 className="font-semibold">Doctor&apos;s answer</h2>
              <span className="text-xs text-muted-foreground">
                {o.answeredAt ? formatIstDateTime(o.answeredAt) : ""}
              </span>
            </div>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {o.answer}
          </p>
          {o.suggestVisit ? (
            <Link
              href={`/doctor/${o.doctor.slug}`}
              className="flex items-center gap-2 rounded-xl bg-hue-amber-soft px-3 py-2 text-sm font-medium text-hue-amber hover:underline"
            >
              <CalendarPlus className="size-4 shrink-0" aria-hidden />
              The doctor suggests a visit. Book one
            </Link>
          ) : null}
          <p className="text-xs text-muted-foreground">
            A written opinion is based on the reports shared and doesn&apos;t
            replace an examination.
          </p>
        </div>
      ) : null}
      {o.status === "DECLINED" || o.status === "EXPIRED" ? (
        <div className="uv-panel flex flex-col gap-2 p-4">
          <p className="text-sm">
            {o.status === "DECLINED" ? (
              <>The doctor declined: “{o.declineReason}”.</>
            ) : (
              "The doctor didn't reply in time."
            )}{" "}
            {o.refundedPaise
              ? `${rupees(o.refundedPaise)} has been refunded.`
              : "Your refund is on its way."}
          </p>
          <Link
            href="/patient/opinions"
            className="text-sm font-medium text-brand hover:underline"
          >
            Ask another doctor
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export default function PatientOpinionPage({ params }: { params: P }) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
