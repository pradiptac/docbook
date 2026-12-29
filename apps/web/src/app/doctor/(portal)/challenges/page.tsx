import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listRunChallenges, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { RunChallengesBoard } from "@/components/engagement/run-challenges-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/challenges");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await listRunChallenges(prisma, ctx.me.user.id, "doctor", undefined, 300).catch(
    () => null,
  );
  if (!data) redirect("/register/doctor");
  return <RunChallengesBoard scope="doctor" initial={data} />;
}

export default function DoctorChallengesPage() {
  return (
    <>
      <PageHeader
        title="Health challenges"
        description="Run a 7 or 21 day challenge, like walking 30 minutes, for your patients. They tick it off once a day."
      />
      <Suspense
        fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
