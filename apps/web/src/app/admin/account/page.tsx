import { Suspense } from "react";
import { AccountOverview } from "@/components/account/account-overview";

export default function AdminAccountPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
      <AccountOverview area="admin" nextPath="/admin/account" />
    </Suspense>
  );
}
