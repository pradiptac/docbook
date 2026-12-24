import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listQuickReplies, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { QuickRepliesBoard } from "@/components/doctor-tools/quick-replies-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/quick-replies");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await listQuickReplies(prisma, ctx.me.user.id).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <QuickRepliesBoard replies={data.replies} starters={data.starters} />;
}

export default function QuickRepliesPage() {
  return (
    <>
      <PageHeader
        title="Quick replies"
        description="Answers you send often. Pick one from the Quick reply button in Messages or a consult chat, then edit it before sending."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
