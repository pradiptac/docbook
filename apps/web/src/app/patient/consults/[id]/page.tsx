import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { getConsultRoom } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { ConsultRoom, type Room } from "@/components/consult/consult-room";
import { getTranslator } from "@/lib/i18n/server-t";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/consults/${id}`);
  const room = await getConsultRoom(prisma, ctx.me.user.id, id).catch(() => null);
  if (!room) notFound();
  if (room.role === "doctor") redirect(`/doctor/instant/${id}`);
  const { t } = await getTranslator();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Link href="/patient/consults" className="uv-btn-ghost h-8 w-fit px-2 text-sm">
        <ArrowLeft className="size-4" aria-hidden />
        {t("consult.myConsults")}
      </Link>
      <ConsultRoom consultId={id} initial={room as Room} />
    </div>
  );
}

export default function PatientConsultRoomPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="db-shimmer mx-auto h-96 w-full max-w-3xl rounded-2xl" aria-hidden />}>
      <Content params={params} />
    </Suspense>
  );
}
