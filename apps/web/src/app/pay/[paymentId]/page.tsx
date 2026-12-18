import { Suspense } from "react";
import { ClientDeskShell } from "@/components/layout/client-desk-shell";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { PayPageClient } from "./pay-page-client";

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
