import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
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
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
