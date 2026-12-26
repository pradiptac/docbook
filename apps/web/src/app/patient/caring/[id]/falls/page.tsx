import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, Footprints } from "lucide-react";
import { prisma } from "@docbook/database";
import { caringFalls } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { FallsPanel } from "@/components/falls/falls-panel";

type Props = { params: Promise<{ id: string }> };

async function Content({ params }: Props) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/caring/${id}/falls`);
  const data = await caringFalls(prisma, ctx.me.user.id, id).catch(() => null);
  if (!data) notFound();
  return (
    <div className="flex flex-col gap-5">
      <Link
        href={`/patient/caring/${encodeURIComponent(id)}`}
        className="inline-flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden />
        {data.name}
      </Link>
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Footprints className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Falls and home safety: {data.firstName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Note a fall, go through the home together and take the yearly
            fall-risk check with {data.firstName}.
          </p>
        </div>
      </div>
      <FallsPanel initial={data} mode="helper" linkId={id} />
    </div>
  );
}

/** Plan M2: a caregiver's view of falls and home safety for the person they help. */
export default function CaringFallsPage(props: Props) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content {...props} />
      </Suspense>
    </PageShell>
  );
}
