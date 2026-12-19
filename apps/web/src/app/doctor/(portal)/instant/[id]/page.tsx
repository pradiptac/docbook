import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { getConsultRoom } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { ConsultRoom, type Room } from "@/components/consult/consult-room";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/doctor/instant/${id}`);
  const room = await getConsultRoom(prisma, ctx.me.user.id, id).catch(() => null);
  if (!room) notFound();
  if (room.role === "patient") redirect(`/patient/consults/${id}`);
  return <ConsultRoom consultId={id} initial={room as Room} />;
}

export default function DoctorConsultRoomPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/doctor/instant" className="uv-btn-ghost h-8 w-fit px-2 text-sm">
        <ArrowLeft className="size-4" aria-hidden />
        Instant consults
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}
