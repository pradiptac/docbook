import { Suspense } from "react";
import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";

async function Content({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ appointmentId?: string }>;
}) {
  const { roomId } = await params;
  const { appointmentId } = await searchParams;

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Telemedicine
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Mock video room
        </h1>
        <p className="text-muted-foreground">
          Console video provider placeholder — no WebRTC. Wire Twilio/Zoom later
          behind the same join API.
        </p>
      </div>
      <section className="uv-fade-up-delay uv-panel flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="font-heading text-2xl font-medium">Room {roomId}</p>
        {appointmentId ? (
          <p className="text-sm text-muted-foreground">
            Appointment {appointmentId}
          </p>
        ) : null}
        <p className="max-w-md text-sm text-muted-foreground">
          Both doctor and patient open this URL after “Join video”. Live media
          is intentionally out of scope for this scaffolding.
        </p>
      </section>
      <Link href="/patient/appointments" className="uv-btn-ghost h-10 w-fit">
        Back to visits
      </Link>
    </div>
  );
}

export default function MockVideoPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ appointmentId?: string }>;
}) {
  return (
    <PageShell width="md">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
