import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listSupportTickets, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { TicketBoard } from "./ticket-board";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/tickets");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/tickets");
  }

  const rows = await listSupportTickets(prisma);
  const initial = rows.map((r) => ({
    id: r.id,
    email: r.email,
    subject: r.subject,
    body: r.body,
    status: r.status,
    adminNote: r.adminNote,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Support tickets
        </h1>
        <p className="text-muted-foreground">
          Triage tickets submitted from `/support`.
        </p>
      </div>
      <AdminNav current="/admin/tickets" />
      <TicketBoard initial={initial} />
    </>
  );
}

export default function AdminTicketsPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
