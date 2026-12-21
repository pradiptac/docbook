import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { VideoRoom } from "./video-room";

export const metadata: Metadata = { title: "Video visit", robots: { index: false, follow: false } };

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
    <VideoRoom roomId={roomId} appointmentId={appointmentId ?? null} />
  );
}

export default function VideoPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ appointmentId?: string }>;
}) {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
