import { Suspense } from "react";
import { AccountOverview } from "@/components/account/account-overview";

export default function DoctorAccountPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <AccountOverview area="doctor" nextPath="/doctor/account" />
    </Suspense>
  );
}
