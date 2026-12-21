import { Suspense } from "react";
import { AccountOverview } from "@/components/account/account-overview";

export default function ClinicAccountPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <AccountOverview area="clinic" nextPath="/clinic/account" />
    </Suspense>
  );
}
