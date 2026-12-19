import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getDoctorByUserId } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { PageHeader } from "@/components/ui/page-header";
import { ShareKit } from "@/components/engagement/share-kit";
import { publicBaseUrl, qrSvg } from "@/lib/share-qr";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/share");
  const doctor = await getDoctorByUserId(prisma, ctx.me.user.id);
  if (!doctor) redirect("/register/doctor");
  const branding = await loadPlatformBranding();
  const url = `${publicBaseUrl()}/doctor/${doctor.slug}`;
  const name = doctor.displayName?.trim() || doctor.user.name;
  const subtitle =
    [doctor.specialities?.[0]?.speciality?.name, doctor.locations?.[0]?.city].filter(Boolean).join(" · ") ||
    "Book online";
  return (
    <ShareKit url={url} name={name} subtitle={subtitle} brand={branding.platformName} qr={await qrSvg(url)} kind="doctor" />
  );
}

export default function DoctorSharePage() {
  return (
    <>
      <PageHeader title="Share & QR" description="Help patients find and book you: one link, a WhatsApp message and a printable QR poster." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
