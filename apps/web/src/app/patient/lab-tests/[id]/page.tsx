import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { AuthorizationError, getMyLabBooking } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { LabOrderClient } from "./order-client";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/lab-tests/${encodeURIComponent(id)}`);
  const booking = await getMyLabBooking(prisma, ctx.me.user.id, id).catch((e: unknown) => {
    if (e instanceof AuthorizationError) return null;
    throw e;
  });
  if (!booking) notFound();
  return <LabOrderClient initial={booking} />;
}

export default function LabOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content params={params} />
    </Suspense>
  );
}
