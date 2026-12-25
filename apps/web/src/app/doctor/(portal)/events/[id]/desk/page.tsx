import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchX } from "lucide-react";
import { prisma } from "@docbook/database";
import { campDesk, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { CampDesk } from "@/components/events/camp-desk";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx)
    redirect(`/login?next=/doctor/events/${encodeURIComponent(id)}/desk`);
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const desk = await campDesk(prisma, ctx.me.user.id, "doctor", id).catch(
    () => null,
  );
  if (!desk)
    return (
      <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
          <SearchX className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold text-foreground">Event not found</h2>
          <p className="text-sm text-muted-foreground">
            It may have been removed, or it belongs to someone else.
          </p>
          <Link
            href="/doctor/events"
            className="text-sm font-medium text-brand hover:underline"
          >
            Back to your events
          </Link>
        </div>
      </div>
    );
  return (
    <CampDesk
      apiBase={`/api/v1/doctors/me/events/${encodeURIComponent(id)}`}
      backHref="/doctor/events"
      initial={desk}
    />
  );
}

export default function DoctorCampDeskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <>
      <PageHeader
        title="Camp desk"
        description="Check people in, add walk-ins and note their readings."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content params={params} />
      </Suspense>
    </>
  );
}
