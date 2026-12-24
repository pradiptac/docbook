import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Clock, MessageSquareText } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  getOpinionSettings,
  listDoctorOpinions,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { OpinionFee } from "@/components/opinions/opinion-fee";
import { OpinionStatus, rupees } from "@/components/opinions/opinion-ui";
import { formatDate, formatIstDateTime } from "@/lib/format-ist";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/opinions");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const userId = ctx.me.user.id;
  const has = await prisma.doctorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!has) redirect("/register/doctor");
  const [settings, items] = await Promise.all([
    getOpinionSettings(prisma, userId),
    listDoctorOpinions(prisma, userId),
  ]);
  const open = items.filter((o) => o.status === "OPEN");
  const earned = items
    .filter((o) => o.status === "ANSWERED")
    .reduce((s, o) => s + o.doctorSharePaise, 0);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        className="uv-fade-up"
        title="Second opinions"
        description="Patients send their reports and a question; you reply in writing."
      />
      {settings.enabled ? (
        <OpinionFee
          feePaise={settings.feePaise}
          sharePct={settings.doctorSharePct}
          replyHours={settings.replyHours}
        />
      ) : (
        <p className="uv-panel p-4 text-sm text-muted-foreground">
          Second opinions are turned off on the platform right now.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="uv-panel flex items-center gap-3 p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
            <Clock className="size-4" aria-hidden />
          </span>
          <span className="flex flex-col">
            <span className="text-lg font-semibold tabular-nums">
              {open.length}
            </span>
            <span className="text-xs text-muted-foreground">
              Waiting for you
            </span>
          </span>
        </div>
        <div className="uv-panel flex items-center gap-3 p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
            <MessageSquareText className="size-4" aria-hidden />
          </span>
          <span className="flex flex-col">
            <span className="text-lg font-semibold tabular-nums">
              {rupees(earned)}
            </span>
            <span className="text-xs text-muted-foreground">
              Earned from answers
            </span>
          </span>
        </div>
      </div>
      {items.length ? (
        <ul className="flex flex-col gap-2">
          {items.map((o) => (
            <li key={o.id}>
              <Link
                href={`/doctor/opinions/${o.id}`}
                className="uv-panel flex items-center gap-3 p-3 transition-colors hover:border-brand/40"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
                  <MessageSquareText className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {o.question}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {o.patientName} · {o.records.length} report
                    {o.records.length === 1 ? "" : "s"} ·{" "}
                    {o.status === "OPEN" && o.dueAt
                      ? `reply by ${formatIstDateTime(o.dueAt)}`
                      : formatDate(o.createdAt)}
                  </span>
                </span>
                <OpinionStatus status={o.status} />
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="uv-panel p-4 text-center text-sm text-muted-foreground">
          No requests yet.
        </p>
      )}
    </div>
  );
}

export default function DoctorOpinionsPage() {
  return (
    <Suspense
      fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
    >
      <Content />
    </Suspense>
  );
}
