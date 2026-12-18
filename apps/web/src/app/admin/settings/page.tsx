import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/settings");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  return (
    <div className="uv-fade-up flex max-w-xl flex-col gap-4">
      <p className="uv-label">Super Admin</p>
      <h1 className="font-heading text-4xl font-semibold tracking-tight">
        Settings
      </h1>
      <p className="text-muted-foreground">
        Platform settings will land here. For now, manage users, verifications,
        and catalog data from the sidebar.
      </p>
      <Link href="/admin" className="uv-btn-primary h-10 w-fit">
        Back to overview
      </Link>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <AppShell area="admin">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </AppShell>
  );
}
