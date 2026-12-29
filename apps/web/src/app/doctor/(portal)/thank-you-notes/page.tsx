import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { doctorThankYous, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { ThankYouWall } from "@/components/thanks/thank-you-wall";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/thank-you-notes");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await doctorThankYous(prisma, ctx.me.user.id, undefined, 1000).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <ThankYouWall enabled={data.enabled} notes={data.notes} />;
}

export default function ThankYouNotesPage() {
  return (
    <>
      <PageHeader
        title="Thank-you notes"
        description="Kind words patients sent after a visit."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
