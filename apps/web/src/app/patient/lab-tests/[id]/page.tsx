import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { AuthorizationError, getMyLabBooking, packagesWithDoctorReview } from "@docbook/business-logic";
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
  // Packages with a doctor's review: offer it once the report is in.
  const reportIn = booking.status === "REPORT_READY" || booking.status === "COMPLETED";
  const reviewPackages = reportIn ? await packagesWithDoctorReview(prisma, booking.items.map((i) => i.labTestId)) : [];
  return <LabOrderClient initial={booking} reviewPackages={reviewPackages} />;
}

export default function LabOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content params={params} />
    </Suspense>
  );
}
