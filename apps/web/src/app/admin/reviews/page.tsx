import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { AdminReviewsClient } from "./reviews-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/reviews");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  return <AdminReviewsClient />;
}

export default function AdminReviewsPage() {
  return (
    <AppShell area="admin" width="xl">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </AppShell>
  );
}
