import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MessagesSquare } from "lucide-react";
import { prisma } from "@docbook/database";
import { getMessageSettings, listDoctorThreads } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { VisitMessages } from "@/components/engagement/visit-messages";
import { MessageSettingsForm } from "./message-settings";
import { formatDateTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "last", header: "Last message" },
  { id: "when", header: "When" },
  { id: "unread", header: "New", align: "right" },
];

const when = (iso: string) => formatDateTime(iso);

async function Content({ searchParams }: { searchParams: Promise<{ visit?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/messages");
  const [settings, threads] = await Promise.all([
    getMessageSettings(prisma, ctx.me.user.id).catch(() => null),
        listDoctorThreads(prisma, ctx.me.user.id, 1000).catch(() => []),
  ]);
  if (!settings) redirect("/register/doctor");
  const open = sp.visit && threads.some((t) => t.appointmentId === sp.visit) ? sp.visit : threads[0]?.appointmentId;

  return (
    <div className="flex flex-col gap-4">
      <MessageSettingsForm initial={settings} />
      {threads.length === 0 ? (
        <div className="uv-panel flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
          <MessagesSquare className="size-6 text-brand" aria-hidden />
          {settings.enabled
            ? "No questions yet. Patients can write from their visit summary after a completed visit."
            : "Messages are off. Turn them on above to let patients ask short follow-up questions after a visit."}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <DataList
            listId="doctor-message-threads"
            label="Conversations"
            columns={COLUMNS}
            cardsClassName="uv-panel flex max-h-[70vh] flex-col divide-y divide-border overflow-y-auto p-0"
            rows={threads.map((t) => ({
              id: t.appointmentId,
              cells: {
                patient: {
                  v: t.patient,
                  node: (
                    <Link href={`/doctor/messages?visit=${t.appointmentId}`} className="font-medium hover:text-brand">
                      {t.patient}
                    </Link>
                  ),
                },
                last: { v: t.last ? `${t.last.fromDoctor ? "You: " : ""}${t.last.body}` : null },
                when: { v: t.last ? when(t.last.at) : null, sort: t.last?.at },
                unread: { v: t.unread },
              },
              card: (
                <div>
                  <Link
                    href={`/doctor/messages?visit=${t.appointmentId}`}
                    aria-current={open === t.appointmentId ? "true" : undefined}
                    className={`flex flex-col gap-0.5 px-4 py-3 text-sm transition-colors hover:bg-muted ${
                      open === t.appointmentId ? "bg-brand-soft/60" : ""
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-medium">{t.patient}</span>
                      {t.unread ? (
                        <span className="rounded-full bg-brand px-1.5 text-[10px] font-semibold text-on-brand">{t.unread}</span>
                      ) : null}
                    </span>
                    {t.last ? (
                      <span className="truncate text-xs text-muted-foreground">
                        {t.last.fromDoctor ? "You: " : ""}
                        {t.last.body}
                      </span>
                    ) : null}
                    <span className="text-[10px] text-muted-foreground">{t.last ? when(t.last.at) : ""}</span>
                  </Link>
                </div>
              ),
            }))}
            className="self-start"
          />
          {open ? <VisitMessages key={open} appointmentId={open} labels="doctor" /> : null}
        </div>
      )}
    </div>
  );
}

export default function DoctorMessagesPage({ searchParams }: { searchParams: Promise<{ visit?: string }> }) {
  return (
    <>
      <PageHeader
        title="Messages"
        description="Short follow-up questions from patients after a visit. Off unless you turn it on; you set the window and your reply hours."
      />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
