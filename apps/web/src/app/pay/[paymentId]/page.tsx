import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientDeskShell } from "@/components/layout/client-desk-shell";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { PayPageClient } from "./pay-page-client";

export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

export default async function PayPage() {
  const branding = await loadPlatformBranding();
  return (
    <Suspense
      fallback={
        <ClientDeskShell width="sm">
          <p className="text-sm text-muted-foreground">Loading payment…</p>
        </ClientDeskShell>
      }
    >
      <PayPageClient brandName={branding.platformName} />
    </Suspense>
  );
}
