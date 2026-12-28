import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountOverview } from "@/components/account/account-overview";

export const metadata: Metadata = { title: "Account" };

export default function PartnerAccountPage() {
  return (
    <Suspense fallback={<div className="h-24 animate-pulse rounded-2xl bg-muted" />}>
      <AccountOverview area="partner" nextPath="/partner/account" />
    </Suspense>
  );
}
