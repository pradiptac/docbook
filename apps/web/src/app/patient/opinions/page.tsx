import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, MessageSquareText } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  getOpinionConfig,
  listFamilyMembers,
  listHealthRecords,
  listMyOpinions,
  listOpinionDoctors,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { EmptyState } from "@/components/ui/empty-state";
import { OpinionAsk } from "@/components/opinions/opinion-ask";
import { OpinionStatus, opinionStatusLabel, rupees } from "@/components/opinions/opinion-ui";
import { formatDate } from "@/lib/format-ist";
import { DataList } from "@/components/ui/data-list/data-list";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SP }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/opinions");
  const userId = ctx.me.user.id;
  const config = await getOpinionConfig(prisma);
  const sp = await searchParams;
  const preselect = typeof sp.doctor === "string" ? sp.doctor : null;
  const [mine, doctors, recs, members] = await Promise.all([
    listMyOpinions(prisma, userId, undefined, { take: 200 }),
    listOpinionDoctors(prisma),
    listHealthRecords(prisma, userId),
    listFamilyMembers(prisma, userId).catch(() => []),
  ]);
  const family = members.map((m) => ({
    id: m.id,
    name: m.relationship === "SELF" ? "Me" : m.fullName,
    self: m.relationship === "SELF",
  }));
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-lavender-soft text-hue-lavender">
          <MessageSquareText className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Second opinion
          </h1>
          <p className="text-sm text-muted-foreground">
            Share your reports with a specialist and get a written answer,
            without a visit.
          </p>
        </div>
      </div>
      {config.enabled ? (
        <OpinionAsk
          doctors={doctors}
          records={recs.records.map((r) => ({
            id: r.id,
            title: r.title,
            kind: r.kind,
            recordDate: r.recordDate,
            familyMemberId: r.familyMemberId,
          }))}
          family={family}
          preselect={preselect}
        />
      ) : (
        <EmptyState
          icon={<MessageSquareText aria-hidden />}
          title="Second opinions are not on"
          description="Check back later."
        />
      )}
      {mine.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Your questions</h2>
          <DataList
            listId="patient-opinions"
            label="Your questions"
            cardsClassName="flex flex-col gap-2"
            columns={[
              { id: "date", header: "Date" },
              { id: "question", header: "Question" },
              { id: "doctor", header: "Doctor" },
              { id: "for", header: "For" },
              { id: "fee", header: "Fee (₹)", align: "right" },
              { id: "status", header: "Status" },
            ]}
            rows={mine.map((o) => ({
              id: o.id,
              cells: {
                date: { v: formatDate(o.createdAt), sort: String(o.createdAt) },
                question: {
                  v: o.question,
                  node: (
                    <Link href={`/patient/opinions/${o.id}`} className="line-clamp-2 min-w-48 font-medium hover:text-brand">
                      {o.question}
                    </Link>
                  ),
                },
                doctor: { v: o.doctor.name },
                for: { v: o.patientName },
                fee: { v: o.feePaise / 100, node: rupees(o.feePaise) },
                status: { v: opinionStatusLabel(o.status), node: <OpinionStatus status={o.status} /> },
              },
              card: (
                <Link
                  href={`/patient/opinions/${o.id}`}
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
                      {o.doctor.name} · {o.patientName} ·{" "}
                      {formatDate(o.createdAt)} · {rupees(o.feePaise)}
                    </span>
                  </span>
                  <OpinionStatus status={o.status} />
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              ),
            }))}
          />
        </section>
      ) : null}
    </div>
  );
}

export default function PatientOpinionsPage({
  searchParams,
}: {
  searchParams: SP;
}) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
