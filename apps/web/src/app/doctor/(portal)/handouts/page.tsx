import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listDoctorHandouts, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { HandoutLibraryBoard } from "@/components/handouts/handout-library-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/handouts");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const data = await listDoctorHandouts(prisma, ctx.me.user.id).catch(
    () => null,
  );
  if (!data) redirect("/register/doctor");
  return <HandoutLibraryBoard initial={data} />;
}

export default function HandoutLibraryPage() {
  return (
    <>
      <PageHeader
        title="Patient leaflets"
        description="Give advice on paper without the paper. Pick a leaflet on the consult screen and the patient reads it in English or Hindi, and can print it."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
