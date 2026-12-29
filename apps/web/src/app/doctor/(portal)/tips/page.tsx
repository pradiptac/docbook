import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listOwnTips, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { OwnTipsBoard } from "@/components/engagement/own-tips-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/tips");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await listOwnTips(prisma, ctx.me.user.id, "doctor", 500).catch(
    () => null,
  );
  if (!data) redirect("/register/doctor");
  return <OwnTipsBoard scope="doctor" initial={data} />;
}

export default function DoctorTipsPage() {
  return (
    <>
      <PageHeader
        title="Health tips"
        description="Write a short tip for your patients, like a camp date or advice for the season. It shows as Today's tip on their Home page."
      />
      <Suspense
        fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
