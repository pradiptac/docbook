import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listFeedback } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { FeedbackInbox } from "@/components/engagement/feedback-inbox";

type Filter = "all" | "low" | "open";

async function Content({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/feedback");
  const filter: Filter = sp.filter === "low" || sp.filter === "open" ? sp.filter : "all";
  const data = await listFeedback(prisma, ctx.me.user.id, "doctor", { filter }).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <FeedbackInbox scope="doctor" basePath="/doctor/feedback" filter={filter} {...data} />;
}

export default function DoctorFeedbackPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  return (
    <>
      <PageHeader
        title="Visit feedback"
        description="Private scores patients give after a visit. Call back anyone who had a rough time."
      />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
