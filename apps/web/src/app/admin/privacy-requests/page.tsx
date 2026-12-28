import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { prisma } from "@docbook/database";
import { listPrivacyRequestsForAdmin, requireRoles } from "@docbook/business-logic";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUserContext } from "@/lib/session";
import { PrivacyRequests } from "./privacy-requests";

export const metadata: Metadata = { title: "Privacy requests" };

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/privacy-requests");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const data = await listPrivacyRequestsForAdmin(prisma, ctx.me.user.id);
  return (
    <>
      <PageHeader className="uv-fade-up" title="Privacy requests" description="People who asked for a copy of their data, or to have it erased." />
      <p className="flex items-start gap-2.5 rounded-2xl bg-hue-amber-soft px-4 py-3 text-sm">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
        Nothing here happens by itself. Requests that are open for more than 7 days are marked. Every action is written to the audit log.
      </p>
      <PrivacyRequests data={data} />
    </>
  );
}

export default function PrivacyRequestsPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}>
      <Content />
    </Suspense>
  );
}
