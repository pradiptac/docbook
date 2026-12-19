import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getOwnedClinic } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { PageHeader } from "@/components/ui/page-header";
import { ShareKit } from "@/components/engagement/share-kit";
import { publicBaseUrl, qrSvg } from "@/lib/share-qr";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/share");
  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/clinic");
  const branding = await loadPlatformBranding();
  const url = `${publicBaseUrl()}/clinic/${clinic.slug}`;
  const city = clinic.branches?.find((b) => b.isPrimary)?.city ?? clinic.branches?.[0]?.city ?? null;
  return (
    <ShareKit
      url={url}
      name={clinic.name}
      subtitle={city ? `${city} · Book a visit online` : "Book a visit online"}
      brand={branding.platformName}
      qr={await qrSvg(url)}
      kind="clinic"
    />
  );
}

export default function ClinicSharePage() {
  return (
    <>
      <PageHeader title="Share & QR" description="Put your booking link everywhere patients look: WhatsApp, Google and a QR poster at the front desk." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
